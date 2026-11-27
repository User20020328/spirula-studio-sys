import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetMockDb } from '@/services/mock/mockDb'
import { attachTestAdminActor } from '@/services/mock/testActor'
import { mockVehicleService } from '@/services/mock/mockVehicleService'

describe('mockVehicleService', () => {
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

  it('returns demo batch with records', async () => {
    const { batch, records } = await mockVehicleService.recognize({
      modelId: 'model-test',
      stateToken: '0:none',
      imageWidth: 640,
      imageHeight: 480,
      captureBlobKey: 'blob:test',
      cameraSnapshot: '{}',
    })
    expect(batch.demo).toBe(true)
    expect(records.length).toBe(2)
  })
})