import { create } from 'zustand'
import { canAccessPath, sanitizeRedirectPath } from '@/domain/permissions'
import { setMockActor } from '@/services/mock/mockAccess'
import { services } from '@/services'
import { AuthError } from '@/services/errors'
import type { AuthUser, LoginInput } from '@/services/types/auth'

export type AuthStatus = 'booting' | 'anonymous' | 'authenticated' | 'session_expired'

interface AuthState {
  status: AuthStatus
  user: AuthUser | null
  bootstrap: () => Promise<void>
  login: (input: LoginInput) => Promise<string>
  logout: () => Promise<void>
  clearSession: () => void
}

function applyActor(user: AuthUser | null) {
  setMockActor(user)
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'booting',
  user: null,

  async bootstrap() {
    try {
      const user = await services.auth.restoreSession()
      if (user) {
        applyActor(user)
        set({ user, status: 'authenticated' })
      } else {
        applyActor(null)
        set({ user: null, status: 'anonymous' })
      }
    } catch {
      applyActor(null)
      set({ user: null, status: 'session_expired' })
    }
  },

  async login(input: LoginInput) {
    const user = await services.auth.login(input)
    applyActor(user)
    set({ user, status: 'authenticated' })
    const params = new URLSearchParams(window.location.search)
    const redirect = sanitizeRedirectPath(params.get('redirect'))
    if (canAccessPath(redirect, user)) return redirect
    return '/quick-survey'
  },

  async logout() {
    try {
      await services.auth.logout()
    } finally {
      get().clearSession()
    }
  },

  clearSession() {
    applyActor(null)
    set({ user: null, status: 'anonymous' })
  },
}))

export function authErrorMessage(err: unknown): string {
  if (err instanceof AuthError) {
    switch (err.code) {
      case 'invalid_credentials':
        return '账号或密码错误'
      case 'disabled':
        return '账号已停用'
      case 'session_expired':
        return '登录已过期，请重新登录'
      case 'unavailable':
        return '服务暂时不可用，请稍后重试'
      default:
        return err.message
    }
  }
  if (err instanceof Error) return err.message
  return '登录失败'
}