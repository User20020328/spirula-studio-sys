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

/** 顶部一级业务导航 */
export const PRIMARY_NAV: NavItemConfig[] = [
  { key: '/quick-survey', label: '事故快勘', permission: 'app' },
  { key: '/projects', label: '案件管理', permission: 'projects' },
  { key: '/training', label: '三维重建', permission: 'training' },
  { key: '/reports', label: '现场图与报告', permission: 'reports' },
  { key: '/admin/users', label: '用户管理', permission: 'admin.users' },
  { key: '/settings', label: '系统设置', permission: 'settings.basic' },
]

/** 深链页面权限（不再出现在一级导航） */
export const DEEP_LINK_NAV: NavItemConfig[] = [
  { key: '/overview', label: '警情工作台', permission: 'app' },
  { key: '/datasets', label: '现场资料', permission: 'datasets' },
  { key: '/models', label: '三维现场', permission: 'models' },
]

/** @deprecated 兼容旧引用；菜单请用 PRIMARY_NAV */
export const NAV_ITEMS: NavItemConfig[] = [...PRIMARY_NAV, ...DEEP_LINK_NAV]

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

export function filterPrimaryNav(user: AuthUser | null | undefined): NavItemConfig[] {
  return PRIMARY_NAV.filter((item) => can(item.permission, user))
}

/** @deprecated 使用 filterPrimaryNav */
export function filterNavItems(user: AuthUser | null | undefined): NavItemConfig[] {
  return filterPrimaryNav(user)
}

export function canAccessPath(pathname: string, user: AuthUser | null | undefined): boolean {
  if (!user?.enabled) return false
  if (pathname === '/login' || pathname === '/403') return true
  if (pathname.startsWith('/admin/users')) return can('admin.users', user)
  if (ADMIN_ONLY_PATH_PREFIXES.some((p) => pathname.startsWith(p))) return isAdmin(user)
  if (pathname.startsWith('/settings')) return can('settings.basic', user)
  if (pathname.startsWith('/quick-survey')) return can('app', user)
  if (pathname.startsWith('/datasets')) return can('datasets', user)
  if (pathname.startsWith('/models')) return can('models', user)
  if (pathname.startsWith('/overview')) return can('app', user)
  if (pathname.startsWith('/training')) return can('training', user)
  if (pathname.startsWith('/reports')) return can('reports', user)
  if (pathname.startsWith('/projects')) return can('projects', user)
  if (pathname.startsWith('/profile')) return can('app', user)
  return can('app', user)
}

export function sanitizeRedirectPath(path: string | null | undefined): string {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return '/quick-survey'
  if (path.startsWith('/login')) return '/quick-survey'
  if (path === '/overview' || path.startsWith('/overview?')) return '/quick-survey'
  return path
}
