import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { Permission } from '@/domain/permissions'
import { can, canAccessPath } from '@/domain/permissions'
import { useAuthUser } from '@/hooks/usePermission'
import { useAuthStore } from '@/store/useAuthStore'

export function RequireAuth() {
  const status = useAuthStore((s) => s.status)
  const user = useAuthUser()
  const location = useLocation()

  if (status === 'booting') return null

  if (!user || status === 'anonymous' || status === 'session_expired') {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

export function GuestOnly() {
  const user = useAuthUser()
  const location = useLocation()
  if (user) {
    return <Navigate to="/quick-survey" replace state={{ from: location }} />
  }
  return <Outlet />
}

export function RequirePermission({ permission }: { permission: Permission }) {
  const user = useAuthUser()
  const location = useLocation()
  if (!can(permission, user)) {
    return <Navigate to="/403" replace state={{ from: location.pathname }} />
  }
  return <Outlet />
}

export function RequirePathAccess() {
  const user = useAuthUser()
  const location = useLocation()
  if (!canAccessPath(location.pathname, user)) {
    return <Navigate to="/403" replace />
  }
  return <Outlet />
}