import { describe, expect, it } from 'vitest'
import { can, canAccessPath, canAccessProject, filterNavItems } from '@/domain/permissions'
import type { AuthUser } from '@/services/types/auth'

const admin: AuthUser = {
  id: 'u-admin',
  username: 'admin',
  displayName: 'Admin',
  role: 'admin',
  enabled: true,
  projectIds: [],
}

const analyst: AuthUser = {
  id: 'u-analyst',
  username: 'analyst',
  displayName: 'Analyst',
  role: 'user',
  enabled: true,
  projectIds: ['proj-intersection', 'proj-parking'],
}

describe('permissions', () => {
  it('admin has user management', () => {
    expect(can('admin.users', admin)).toBe(true)
    expect(can('admin.users', analyst)).toBe(false)
  })

  it('filters nav for analyst', () => {
    const keys = filterNavItems(analyst).map((n) => n.key)
    expect(keys).not.toContain('/admin/users')
    expect(keys).toContain('/projects')
    expect(keys).toContain('/quick-survey')
    expect(keys).not.toContain('/overview')
    expect(keys).not.toContain('/datasets')
    expect(keys).not.toContain('/models')
  })

  it('project scope', () => {
    expect(canAccessProject(analyst, 'proj-campus')).toBe(false)
    expect(canAccessProject(analyst, 'proj-parking')).toBe(true)
    expect(canAccessProject(admin, 'proj-campus')).toBe(true)
  })

  it('path access', () => {
    expect(canAccessPath('/admin/users', analyst)).toBe(false)
    expect(canAccessPath('/projects', analyst)).toBe(true)
    expect(canAccessPath('/settings', analyst)).toBe(true)
  })
})