import { canAccessProject, isAdmin } from '@/domain/permissions'
import { ForbiddenError } from '@/services/errors'
import type { AuthUser } from '@/services/types/auth'
import type { Project } from '@/services/types'

let mockActor: AuthUser | null = null

export function setMockActor(user: AuthUser | null) {
  mockActor = user
}

export function getMockActor(): AuthUser | null {
  return mockActor
}

export function requireActor(): AuthUser {
  if (!mockActor?.enabled) throw new ForbiddenError('未登录或会话无效')
  return mockActor
}

export function assertProjectAccess(projectId: string) {
  const actor = requireActor()
  if (!canAccessProject(actor, projectId)) {
    throw new ForbiddenError('无权访问该项目')
  }
}

export function filterByProjectAccess<T extends { projectId: string }>(items: T[]): T[] {
  const actor = mockActor
  if (!actor) return []
  if (isAdmin(actor)) return items
  const allowed = new Set(actor.projectIds)
  return items.filter((i) => allowed.has(i.projectId))
}

export function filterProjectIds(ids: string[]): string[] {
  const actor = mockActor
  if (!actor) return []
  if (isAdmin(actor)) return ids
  const allowed = new Set(actor.projectIds)
  return ids.filter((id) => allowed.has(id))
}

export function filterProjects(projects: Project[]): Project[] {
  const actor = mockActor
  if (!actor) return []
  if (isAdmin(actor)) return projects
  const allowed = new Set(actor.projectIds)
  return projects.filter((p) => allowed.has(p.id))
}

export function assertAdmin() {
  const actor = requireActor()
  if (!isAdmin(actor)) throw new ForbiddenError('需要管理员权限')
  return actor
}