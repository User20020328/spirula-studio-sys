import { toAuthUser } from '@/services/mock/mockUserUtils'
import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import { hashPasswordSync } from '@/mocks/authSeed'
import { AuthError } from '@/services/errors'
import type { AuthService, AuthUser, LoginInput } from '@/services/types/auth'

const SESSION_STORAGE_KEY = 'spirula-session-id'

const SESSION_TTL_MS = 8 * 60 * 60 * 1000
const SESSION_TTL_REMEMBER_MS = 30 * 24 * 60 * 60 * 1000

let loginInFlight = false
let activeSessionId: string | null = null

function hasBrowserStorage() {
  return typeof localStorage !== 'undefined' && typeof sessionStorage !== 'undefined'
}

function readStoredSessionId(): string | null {
  if (!hasBrowserStorage()) return activeSessionId
  return localStorage.getItem(SESSION_STORAGE_KEY) || sessionStorage.getItem(SESSION_STORAGE_KEY)
}

function writeSessionId(sessionId: string, rememberMe: boolean) {
  activeSessionId = sessionId
  if (!hasBrowserStorage()) return
  localStorage.removeItem(SESSION_STORAGE_KEY)
  sessionStorage.removeItem(SESSION_STORAGE_KEY)
  if (rememberMe) localStorage.setItem(SESSION_STORAGE_KEY, sessionId)
  else sessionStorage.setItem(SESSION_STORAGE_KEY, sessionId)
}

function clearSessionId() {
  activeSessionId = null
  if (!hasBrowserStorage()) return
  localStorage.removeItem(SESSION_STORAGE_KEY)
  sessionStorage.removeItem(SESSION_STORAGE_KEY)
}

function findSession(sessionId: string) {
  const db = getMockDb()
  return db.authSessions.find((s) => s.sessionId === sessionId) ?? null
}

function findUserById(userId: string) {
  return getMockDb().users.find((u) => u.id === userId) ?? null
}

function pruneExpiredSessions() {
  const db = getMockDb()
  const now = Date.now()
  db.authSessions = db.authSessions.filter((s) => Date.parse(s.expiresAt) > now)
  persistMockDb()
}

function resolveUserFromSession(sessionId: string | null): AuthUser | null {
  if (!sessionId) return null
  pruneExpiredSessions()
  const session = findSession(sessionId)
  if (!session) {
    clearSessionId()
    return null
  }
  if (Date.parse(session.expiresAt) <= Date.now()) {
    const db = getMockDb()
    db.authSessions = db.authSessions.filter((s) => s.sessionId !== sessionId)
    persistMockDb()
    clearSessionId()
    return null
  }
  const row = findUserById(session.userId)
  if (!row || !row.enabled) {
    clearSessionId()
    return null
  }
  return toAuthUser(row)
}

export const mockAuthService: AuthService = {
  async login(input: LoginInput): Promise<AuthUser> {
    if (loginInFlight) throw new AuthError('unavailable', '正在登录，请稍候')
    loginInFlight = true
    try {
      const username = input.username.trim()
      const db = getMockDb()
      const row = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase())
      if (!row) throw new AuthError('invalid_credentials', '账号或密码错误')
      if (!row.enabled) throw new AuthError('disabled', '账号已停用，请联系管理员')
      const hash = hashPasswordSync(input.password)
      if (row.passwordHash !== hash) throw new AuthError('invalid_credentials', '账号或密码错误')

      const ttl = input.rememberMe ? SESSION_TTL_REMEMBER_MS : SESSION_TTL_MS
      const sessionId = newId('sess')
      const expiresAt = new Date(Date.now() + ttl).toISOString()
      db.authSessions.push({
        sessionId,
        userId: row.id,
        expiresAt,
        createdAt: new Date().toISOString(),
      })
      persistMockDb()
      writeSessionId(sessionId, !!input.rememberMe)
      return toAuthUser(row)
    } finally {
      loginInFlight = false
    }
  },

  async logout(): Promise<void> {
    const sessionId = activeSessionId ?? readStoredSessionId()
    if (sessionId) {
      const db = getMockDb()
      db.authSessions = db.authSessions.filter((s) => s.sessionId !== sessionId)
      persistMockDb()
    }
    clearSessionId()
  },

  async restoreSession(): Promise<AuthUser | null> {
    const sessionId = readStoredSessionId()
    activeSessionId = sessionId
    return resolveUserFromSession(sessionId)
  },

  async getCurrentUser(): Promise<AuthUser | null> {
    const sessionId = activeSessionId ?? readStoredSessionId()
    return resolveUserFromSession(sessionId)
  },
}

export function syncMockAuthSessionFromStorage() {
  activeSessionId = readStoredSessionId()
}