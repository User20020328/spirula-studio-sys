import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import type { VehicleRecognitionBatch, VehicleRecord } from '@/services/types'

function touch() {
  persistMockDb()
}

export const mockVehicleService = {
  async recognize(input: {
    modelId: string
    modelVersionId?: string
    stateToken: string
    imageWidth: number
    imageHeight: number
    captureBlobKey: string
    cameraSnapshot: string
  }): Promise<{ batch: VehicleRecognitionBatch; records: VehicleRecord[] }> {
    const db = getMockDb()
    if (!db.vehicleBatches) db.vehicleBatches = []
    if (!db.vehicleRecords) db.vehicleRecords = []
    const batchId = newId('vbatch')
    const now = new Date().toISOString()
    const batch: VehicleRecognitionBatch = {
      id: batchId,
      modelId: input.modelId,
      modelVersionId: input.modelVersionId,
      captureBlobKey: input.captureBlobKey,
      imageWidth: input.imageWidth,
      imageHeight: input.imageHeight,
      cameraSnapshot: input.cameraSnapshot,
      stateToken: input.stateToken,
      demo: true,
      createdAt: now,
    }
    const records: VehicleRecord[] = [
      {
        id: newId('veh'),
        batchId,
        modelId: input.modelId,
        modelVersionId: input.modelVersionId,
        vehicleType: '轿车',
        color: '白色',
        plateText: '未识别',
        detConfidence: 0.82,
        anchor: { x: 0.4, y: 0.12, z: -0.3 },
        anchorStatus: 'anchored',
        bbox2d: { x: 0.15, y: 0.35, w: 0.35, h: 0.28 },
        needsReview: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: newId('veh'),
        batchId,
        modelId: input.modelId,
        modelVersionId: input.modelVersionId,
        vehicleType: 'SUV',
        color: '黑色',
        plateText: '演示·A12345',
        detConfidence: 0.71,
        anchorStatus: 'unanchored',
        bbox2d: { x: 0.52, y: 0.4, w: 0.3, h: 0.25 },
        plateBox2d: { x: 0.58, y: 0.58, w: 0.12, h: 0.05 },
        needsReview: true,
        createdAt: now,
        updatedAt: now,
      },
    ]
    db.vehicleBatches.push(batch)
    db.vehicleRecords.push(...records)
    touch()
    return { batch, records }
  },
  listBatches(modelId: string) {
    const db = getMockDb()
    return (db.vehicleBatches ?? []).filter((b) => b.modelId === modelId)
  },
  listRecords(batchId: string) {
    const db = getMockDb()
    return (db.vehicleRecords ?? []).filter((r) => r.batchId === batchId)
  },
}