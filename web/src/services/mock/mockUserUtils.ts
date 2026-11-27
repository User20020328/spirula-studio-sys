import type { AuthUser, StoredUserRow, UserRecord } from '@/services/types/auth'

export function toAuthUser(row: StoredUserRow): AuthUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: row.role,
    enabled: row.enabled,
    projectIds: [...row.projectIds],
  }
}

export function toUserRecord(row: StoredUserRow): UserRecord {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: row.role,
    enabled: row.enabled,
    projectIds: [...row.projectIds],
    passwordSetAt: row.passwordSetAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}