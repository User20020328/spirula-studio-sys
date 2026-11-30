import { assertProjectAccess, requireActor } from '@/services/mock/mockAccess'
import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import type { CaseSignatureRecord } from '@/services/types'

function touch() {
  persistMockDb()
}

function ensureSignatures() {
  const db = getMockDb()
  if (!db.signatures) db.signatures = []
  return db.signatures
}

export const mockSignatureService = {
  async listByProject(projectId: string): Promise<CaseSignatureRecord[]> {
    assertProjectAccess(projectId)
    return ensureSignatures()
      .filter((s) => s.projectId === projectId)
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  },

  async create(input: {
    projectId: string
    reportId: string
    reportRevision: number
    signerRole: string
    signerName: string
    method: 'canvas' | 'image_import'
    imageAssetId: string
    createdBy: string
  }): Promise<CaseSignatureRecord> {
    assertProjectAccess(input.projectId)
    requireActor()
    const row: CaseSignatureRecord = {
      id: newId('sig'),
      projectId: input.projectId,
      reportId: input.reportId,
      reportRevision: input.reportRevision,
      signerRole: input.signerRole,
      signerName: input.signerName,
      method: input.method,
      imageAssetId: input.imageAssetId,
      createdAt: new Date().toISOString(),
      createdBy: input.createdBy,
    }
    ensureSignatures().unshift(row)
    touch()
    return row
  },
}
