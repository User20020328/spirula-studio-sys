import { can, filterPrimaryNav } from '@/domain/permissions'
import type { Permission } from '@/domain/permissions'
import { useAuthStore } from '@/store/useAuthStore'

export function useAuthUser() {
  return useAuthStore((s) => s.user)
}

export function usePermission(permission: Permission): boolean {
  const user = useAuthUser()
  return can(permission, user)
}

export function useNavItems() {
  const user = useAuthUser()
  return filterPrimaryNav(user)
}