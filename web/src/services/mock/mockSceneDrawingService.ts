import { createEmptySceneDrawing, type SceneDrawingDocument } from '@/domain/sceneDrawing/types'
import type { SceneDiagramKind } from '@/domain/sceneTypeCLayout'
import { assertProjectAccess, requireActor } from '@/services/mock/mockAccess'
import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import { blobKeyForDrawingRaster, putBlob } from '@/services/persistence/blobStore'

function touch() {
  persistMockDb()
}

function reportOrThrow(reportId: string) {
  const db = getMockDb()
  const report = db.reports.find((r) => r.id === reportId)
  if (!report) throw new Error('报告不存在')
  assertProjectAccess(report.projectId)
  return report
}

function kindFromReport(report: { fields: Record<string, string> }): SceneDiagramKind {
  const k = report.fields.sceneDiagramKind
  return k === 'overhead' ? 'overhead' : 'real_scene'
}

export const mockSceneDrawingService = {
  async getByReport(reportId: string): Promise<SceneDrawingDocument | null> {
    requireActor()
    const report = reportOrThrow(reportId)
    const db = getMockDb()
    if (!db.sceneDrawingDocuments) db.sceneDrawingDocuments = []
    const byField = report.fields.sceneDrawingDocumentId
    if (byField) {
      return db.sceneDrawingDocuments.find((d) => d.id === byField) ?? null
    }
    return db.sceneDrawingDocuments.find((d) => d.reportId === reportId) ?? null
  },

  async getOrCreate(reportId: string): Promise<SceneDrawingDocument> {
    requireActor()
    const existing = await this.getByReport(reportId)
    if (existing) return existing
    const report = reportOrThrow(reportId)
    const db = getMockDb()
    if (!db.sceneDrawingDocuments) db.sceneDrawingDocuments = []
    const kind = kindFromReport(report)
    const doc = createEmptySceneDrawing(reportId, newId('scene-drawing'), kind)
    if (report.mainImageAssetId) {
      doc.originalImageAssetId = report.mainImageAssetId
      doc.workingImageAssetId = report.mainImageAssetId
    }
    db.sceneDrawingDocuments.push(doc)
    report.fields = { ...report.fields, sceneDrawingDocumentId: doc.id, sceneDiagramKind: kind }
    report.updatedAt = new Date().toISOString()
    touch()
    return doc
  },

  async save(doc: SceneDrawingDocument): Promise<SceneDrawingDocument> {
    requireActor()
    const report = reportOrThrow(doc.reportId)
    const db = getMockDb()
    if (!db.sceneDrawingDocuments) db.sceneDrawingDocuments = []
    const idx = db.sceneDrawingDocuments.findIndex((d) => d.id === doc.id)
    const next = { ...doc, updatedAt: new Date().toISOString() }
    if (idx >= 0) db.sceneDrawingDocuments[idx] = next
    else db.sceneDrawingDocuments.push(next)
    report.fields = {
      ...report.fields,
      sceneDrawingDocumentId: next.id,
      sceneDiagramKind: next.sceneDiagramKind,
      captureHeight:
        next.heightSource !== 'unset' && next.captureHeightMm != null
          ? String(next.captureHeightMm)
          : report.fields.captureHeight || '',
    }
    report.updatedAt = new Date().toISOString()
    touch()
    return next
  },

  async saveAndApply(
    doc: SceneDrawingDocument,
    rasterBlob: Blob,
  ): Promise<{ doc: SceneDrawingDocument; reportId: string; rasterKey: string }> {
    requireActor()
    const saved = await this.save(doc)
    const report = reportOrThrow(doc.reportId)
    const revision = (report.drawingRevision ?? 0) + 1
    const rasterKey = blobKeyForDrawingRaster(saved.id, revision)
    await putBlob(rasterKey, rasterBlob, rasterBlob.type || 'image/png')
    report.mainImageAssetId = rasterKey
    report.pendingMainImageAssetId = rasterKey
    report.drawingRevision = revision
    report.sourceScreenshotId = undefined
    report.updatedAt = new Date().toISOString()
    touch()
    return { doc: saved, reportId: report.id, rasterKey }
  },
}
