import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetMockDb } from '@/services/mock/mockDb'
import { attachTestAdminActor } from '@/services/mock/testActor'
import { mockReportService } from '@/services/mock/mockReportService'

function stubLocalStorage() {
  const store: Record<string, string> = {}
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v
    },
    removeItem: (k: string) => {
      delete store[k]
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k])
    },
  })
}

describe('mockReportService uniqueness', () => {
  beforeEach(() => {
    stubLocalStorage()
    resetMockDb()
    attachTestAdminActor()
  })

  it('getOrCreate returns same id', async () => {
    const a = await mockReportService.getOrCreate('proj-intersection', 'record')
    const b = await mockReportService.getOrCreate('proj-intersection', 'record')
    expect(a.id).toBe(b.id)
  })

  it('regenerate keeps report id', async () => {
    const r = await mockReportService.getOrCreate('proj-campus', 'scene')
    await mockReportService.update(r.id, { mainImageAssetId: 'img:test', status: 'draft' })
    const job = await mockReportService.startGenerate(r.id)
    expect(job.reportId).toBe(r.id)
  })
})