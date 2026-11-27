import { beforeEach, describe, expect, it } from 'vitest'
import { setMockActor } from '@/services/mock/mockAccess'
import { resetMockDb } from '@/services/mock/mockDb'
import { mockAuthService } from '@/services/mock/mockAuthService'
import { AuthError } from '@/services/errors'

describe('mockAuthService', () => {
  beforeEach(() => {
    resetMockDb()
    setMockActor(null)
    if (typeof sessionStorage !== 'undefined') sessionStorage.clear()
    if (typeof localStorage !== 'undefined') localStorage.clear()
  })

  it('logs in admin and restores session', async () => {
    const user = await mockAuthService.login({ username: 'admin', password: 'Admin@2026' })
    expect(user.role).toBe('admin')
    const restored = await mockAuthService.restoreSession()
    expect(restored?.username).toBe('admin')
  })

  it('rejects analyst wrong project list via actor', async () => {
    const user = await mockAuthService.login({ username: 'analyst', password: 'Analyst@2026' })
    expect(user.projectIds).toContain('proj-intersection')
    expect(user.projectIds).not.toContain('proj-campus')
  })

  it('fails on bad password', async () => {
    await expect(mockAuthService.login({ username: 'admin', password: 'wrong' })).rejects.toBeInstanceOf(AuthError)
  })
})