import { hashPasswordSync } from '@/mocks/authSeed'
import { toUserRecord } from '@/services/mock/mockUserUtils'
import { getMockActor, requireActor } from '@/services/mock/mockAccess'
import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import { AuthError } from '@/services/errors'
import type { UserAdminService, UserCreateInput, UserRecord, UserUpdateInput } from '@/services/types/auth'

function assertAdmin() {
  const actor = requireActor()
  if (actor.role !== 'admin') throw new AuthError('forbidden', '需要管理员权限')
  return actor
}

function countEnabledAdmins() {
  return getMockDb().users.filter((u) => u.role === 'admin' && u.enabled).length
}

export const mockUserService: UserAdminService = {
  async list(): Promise<UserRecord[]> {
    assertAdmin()
    return getMockDb().users.map(toUserRecord)
  },

  async create(input: UserCreateInput): Promise<UserRecord> {
    assertAdmin()
    const db = getMockDb()
    if (db.users.some((u) => u.username.toLowerCase() === input.username.trim().toLowerCase())) {
      throw new AuthError('conflict', '用户名已存在')
    }
    const ts = new Date().toISOString()
    const row = {
      id: newId('user'),
      username: input.username.trim(),
      displayName: input.displayName.trim(),
      role: input.role,
      enabled: input.enabled ?? true,
      projectIds: input.role === 'admin' ? [] : [...(input.projectIds ?? [])],
      passwordHash: hashPasswordSync(input.password),
      passwordSetAt: ts,
      createdAt: ts,
      updatedAt: ts,
    }
    db.users.unshift(row)
    persistMockDb()
    return toUserRecord(row)
  },

  async update(id: string, input: UserUpdateInput): Promise<UserRecord> {
    const actor = assertAdmin()
    const db = getMockDb()
    const idx = db.users.findIndex((u) => u.id === id)
    if (idx < 0) throw new AuthError('forbidden', '用户不存在')
    const current = db.users[idx]

    if (id === actor.id && (input.role !== undefined || input.enabled === false)) {
      throw new AuthError('forbidden', '不能修改自己的角色或停用自己')
    }

    const nextRole = input.role ?? current.role
    const nextEnabled = input.enabled ?? current.enabled

    const losingLastAdmin =
      current.role === 'admin' &&
      current.enabled &&
      countEnabledAdmins() <= 1 &&
      (nextRole !== 'admin' || !nextEnabled)
    if (losingLastAdmin) {
      throw new AuthError('conflict', '至少需要一名有效管理员')
    }

    db.users[idx] = {
      ...current,
      displayName: input.displayName?.trim() ?? current.displayName,
      role: nextRole,
      enabled: nextEnabled,
      projectIds: nextRole === 'admin' ? [] : [...(input.projectIds ?? current.projectIds)],
      updatedAt: new Date().toISOString(),
    }
    persistMockDb()
    return toUserRecord(db.users[idx])
  },

  async setEnabled(id: string, enabled: boolean): Promise<UserRecord> {
    return this.update(id, { enabled })
  },

  async resetPassword(id: string, password: string): Promise<void> {
    assertAdmin()
    const db = getMockDb()
    const idx = db.users.findIndex((u) => u.id === id)
    if (idx < 0) throw new AuthError('forbidden', '用户不存在')
    const ts = new Date().toISOString()
    db.users[idx] = {
      ...db.users[idx],
      passwordHash: hashPasswordSync(password),
      passwordSetAt: ts,
      updatedAt: ts,
    }
    persistMockDb()
  },
}

export function getActorUserRecord(): UserRecord | null {
  const actor = getMockActor()
  if (!actor) return null
  const row = getMockDb().users.find((u) => u.id === actor.id)
  return row ? toUserRecord(row) : null
}