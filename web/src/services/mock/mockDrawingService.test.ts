import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetMockDb } from '@/services/mock/mockDb'
import { attachTestAdminActor } from '@/services/mock/testActor'
import { mockDrawingService } from '@/services/mock/mockDrawingService'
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

describe('mockDrawingService', () => {
  beforeEach(() => {
    stubLocalStorage()
    resetMockDb()
    attachTestAdminActor()
  })

  it('getOrCreate binds drawing to report and persists across get', async () => {
    const report = await mockReportService.getOrCreate('proj-campus', 'record')
    const a = await mockDrawingService.getOrCreate(report.id)
    const b = await mockDrawingService.getByReport(report.id)
    expect(b?.id).toBe(a.id)
    const refreshed = await mockReportService.get(report.id)
    expect(refreshed?.drawingDocumentId).toBe(a.id)
  })

  it('save keeps objects editable', async () => {
    const report = await mockReportService.getOrCreate('proj-campus', 'record')
    const doc = await mockDrawingService.getOrCreate(report.id)
    doc.objects.push({
      id: 'line-test',
      type: 'line',
      layerId: 'layer-road',
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
      style: { stroke: '#000', strokeWidth: 2, fill: 'none', opacity: 1 },
      x2: 100,
      y2: 0,
    })
    const saved = await mockDrawingService.save(doc)
    expect(saved.objects).toHaveLength(1)
    const again = await mockDrawingService.getByReport(report.id)
    expect(again?.objects[0]?.id).toBe('line-test')
  })
})
