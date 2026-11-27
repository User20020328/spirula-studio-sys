import type { AuthUser, UserRole } from '@/services/types/auth'

export type Permission =
  | 'app'
  | 'admin.users'
  | 'admin.settings'
  | 'projects'
  | 'datasets'
  | 'training'
  | 'models'
  | 'reports'
  | 'settings.basic'

export interface NavItemConfig {
  key: string
  label: string
  permission: Permission
}

export const NAV_ITEMS: NavItemConfig[] = [
  { key: '/overview', label: '警情工作台', permission: 'app' },
  { key: '/projects', label: '案件管理', permission: 'projects' },
  { key: '/datasets', label: '现场资料', permission: 'datasets' },
  { key: '/training', label: '现场重建', permission: 'training' },
  { key: '/models', label: '三维现场', permission: 'models' },
  { key: '/reports', label: '现场图与报告', permission: 'reports' },
  { key: '/admin/users', label: '用户管理', permission: 'admin.users' },
  { key: '/settings', label: '系统设置', permission: 'settings.basic' },
]

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    'app',
    'admin.users',
    'admin.settings',
    'projects',
    'datasets',
    'training',
    'models',
    'reports',
    'settings.basic',
  ],
  user: ['app', 'projects', 'datasets', 'training', 'models', 'reports', 'settings.basic'],
}

const ADMIN_ONLY_PATH_PREFIXES = ['/admin']

export function isAdmin(user: AuthUser | null | undefined): boolean {
  return user?.role === 'admin'
}

export function can(permission: Permission, user: AuthUser | null | undefined): boolean {
  if (!user || !user.enabled) return false
  return ROLE_PERMISSIONS[user.role].includes(permission)
}

export function roleLabel(role: UserRole): string {
  return role === 'admin' ? '管理员' : '普通用户'
}

export function accessibleProjectIds(user: AuthUser | null | undefined): string[] | 'all' {
  if (!user) return []
  if (isAdmin(user)) return 'all'
  return user.projectIds
}

export function canAccessProject(user: AuthUser | null | undefined, projectId: string): boolean {
  const scope = accessibleProjectIds(user)
  if (scope === 'all') return true
  return scope.includes(projectId)
}

export function filterNavItems(user: AuthUser | null | undefined): NavItemConfig[] {
  return NAV_ITEMS.filter((item) => can(item.permission, user))
}

export function canAccessPath(pathname: string, user: AuthUser | null | undefined): boolean {
  if (!user?.enabled) return false
  if (pathname === '/login' || pathname === '/403') return true
  if (pathname.startsWith('/admin/users')) return can('admin.users', user)
  if (ADMIN_ONLY_PATH_PREFIXES.some((p) => pathname.startsWith(p))) return isAdmin(user)
  if (pathname.startsWith('/settings')) return can('settings.basic', user)
  const hit = NAV_ITEMS.find((n) => n.key !== '/admin/users' && pathname.startsWith(n.key))
  if (hit) return can(hit.permission, user)
  if (pathname.startsWith('/profile')) return can('app', user)
  return can('app', user)
}

export function sanitizeRedirectPath(path: string | null | undefined): string {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return '/overview'
  if (path.startsWith('/login')) return '/overview'
  return path
}