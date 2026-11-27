import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetMockDb, getMockDb } from '@/services/mock/mockDb'
import { attachTestAdminActor } from '@/services/mock/testActor'
import { mockDatasetService } from '@/services/mock/mockDatasetService'
import type { DatasetUserConfig } from '@/services/types'

describe('mockDatasetJob', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    })
    resetMockDb()
    attachTestAdminActor()
  })

  it('prevents duplicate submit while running', async () => {
    const db = getMockDb()
    const project = db.projects[0]
    const asset = {
      id: 'asset-test',
      projectId: project.id,
      name: 't.mp4',
      type: 'video' as const,
      sizeBytes: 1e6,
      durationSec: 30,
      uploadProgress: 100,
      status: 'done' as const,
      createdAt: new Date().toISOString(),
    }
    db.sourceAssets.push(asset)

    const cfg: DatasetUserConfig = {
      projectId: project.id,
      name: '并发测试集',
      sourceAssetIds: [asset.id],
      captureType: 'auto',
      processingPreset: 'quick',
      interference: 'none',
    }
    const ds = await mockDatasetService.createOrUpdateDraft(project.id, cfg.name, cfg)
    const j1 = await mockDatasetService.startJobWithConfig(ds.id, cfg)
    const j2 = await mockDatasetService.getJobForDataset(ds.id)
    expect(j2?.id).toBe(j1.id)
  })
})