import { describe, expect, it, beforeEach } from 'vitest'
import { useVehicleRecognitionStore } from '@/store/useVehicleRecognitionStore'
import type { VehicleRecord } from '@/services/types'

const baseRecord = (id: string, anchorStatus: VehicleRecord['anchorStatus']): VehicleRecord => ({
  id,
  batchId: 'b1',
  modelId: 'm1',
  modelVersionId: 'v1',
  color: '白',
  vehicleType: '轿车',
  plateText: '浙A00001',
  anchorStatus,
  needsReview: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
})

describe('useVehicleRecognitionStore', () => {
  beforeEach(() => {
    useVehicleRecognitionStore.setState({
      batch: {
        id: 'b1',
        modelId: 'm1',
        modelVersionId: 'v1',
        cameraSnapshot: '{}',
        captureBlobKey: 'k',
        imageWidth: 1,
        imageHeight: 1,
        stateToken: '0:none',
        createdAt: new Date().toISOString(),
        demo: true,
      },
      records: [baseRecord('r1', 'anchored'), baseRecord('r2', 'unanchored')],
      job: 'idle',
    })
  })

  it('marks anchored records stale after geometry edit', () => {
    useVehicleRecognitionStore.getState().markAnchorsStale()
    const { records, batch } = useVehicleRecognitionStore.getState()
    expect(records.find((r) => r.id === 'r1')?.anchorStatus).toBe('stale')
    expect(records.find((r) => r.id === 'r2')?.anchorStatus).toBe('unanchored')
    expect(batch?.stale).toBe(true)
  })
})