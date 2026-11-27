import type { Permission } from '@/domain/permissions'
import { usePermission } from '@/hooks/usePermission'

export function PermissionGate({
  permission,
  children,
  fallback = null,
}: {
  permission: Permission
  children: React.ReactNode
  fallback?: React.ReactNode
}) {
  const allowed = usePermission(permission)
  if (!allowed) return <>{fallback}</>
  return <>{children}</>
}