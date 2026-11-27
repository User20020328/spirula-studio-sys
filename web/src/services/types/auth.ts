export type UserRole = 'admin' | 'user'

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'disabled'
  | 'session_expired'
  | 'unavailable'
  | 'forbidden'
  | 'conflict'

export interface AuthUser {
  id: string
  username: string
  displayName: string
  role: UserRole
  enabled: boolean
  projectIds: string[]
}

export interface LoginInput {
  username: string
  password: string
  rememberMe?: boolean
}

export interface SessionInfo {
  sessionId: string
  expiresAt: string
  rememberMe: boolean
}

export interface UserRecord {
  id: string
  username: string
  displayName: string
  role: UserRole
  enabled: boolean
  projectIds: string[]
  passwordSetAt: string
  createdAt: string
  updatedAt: string
}

export interface UserCreateInput {
  username: string
  displayName: string
  role: UserRole
  password: string
  projectIds?: string[]
  enabled?: boolean
}

export interface UserUpdateInput {
  displayName?: string
  role?: UserRole
  projectIds?: string[]
  enabled?: boolean
}

export interface AuthSessionRow {
  sessionId: string
  userId: string
  expiresAt: string
  createdAt: string
}

export interface StoredUserRow {
  id: string
  username: string
  displayName: string
  role: UserRole
  enabled: boolean
  projectIds: string[]
  passwordHash: string
  passwordSetAt: string
  createdAt: string
  updatedAt: string
}

export interface AuthService {
  login(input: LoginInput): Promise<AuthUser>
  logout(): Promise<void>
  restoreSession(): Promise<AuthUser | null>
  getCurrentUser(): Promise<AuthUser | null>
}

export interface UserAdminService {
  list(): Promise<UserRecord[]>
  create(input: UserCreateInput): Promise<UserRecord>
  update(id: string, input: UserUpdateInput): Promise<UserRecord>
  setEnabled(id: string, enabled: boolean): Promise<UserRecord>
  resetPassword(id: string, password: string): Promise<void>
}