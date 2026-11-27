import type { AuthSessionRow, StoredUserRow } from '@/services/types/auth'

const now = () => new Date().toISOString()

function seedUsers(): StoredUserRow[] {
  const ts = now()
  return [
    {
      id: 'user-admin',
      username: 'admin',
      displayName: '系统管理员',
      role: 'admin',
      enabled: true,
      projectIds: [],
      passwordHash: '',
      passwordSetAt: ts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'user-analyst',
      username: 'analyst',
      displayName: '业务分析员',
      role: 'user',
      enabled: true,
      projectIds: ['proj-intersection', 'proj-parking'],
      passwordHash: '',
      passwordSetAt: ts,
      createdAt: ts,
      updatedAt: ts,
    },
  ]
}

export function hashPasswordSync(password: string): string {
  let h = 2166136261
  for (let i = 0; i < password.length; i++) {
    h ^= password.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return `fnv1a-${(h >>> 0).toString(16)}-${password.length}`
}

export function buildAuthSeed(): { users: StoredUserRow[]; sessions: AuthSessionRow[] } {
  const users = seedUsers()
  users[0].passwordHash = hashPasswordSync('Admin@2026')
  users[1].passwordHash = hashPasswordSync('Analyst@2026')
  return { users, sessions: [] }
}