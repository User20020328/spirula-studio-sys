import { createEmptyDrawing, type DrawingDocument } from '@/domain/drawing/types'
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

export const mockDrawingService = {
  async getByReport(reportId: string): Promise<DrawingDocument | null> {
    requireActor()
    const report = reportOrThrow(reportId)
    const db = getMockDb()
    if (!db.drawingDocuments) db.drawingDocuments = []
    if (report.drawingDocumentId) {
      return db.drawingDocuments.find((d) => d.id === report.drawingDocumentId) ?? null
    }
    return db.drawingDocuments.find((d) => d.reportId === reportId) ?? null
  },

  async getOrCreate(reportId: string): Promise<DrawingDocument> {
    requireActor()
    const existing = await this.getByReport(reportId)
    if (existing) return existing
    const report = reportOrThrow(reportId)
    const db = getMockDb()
    if (!db.drawingDocuments) db.drawingDocuments = []
    const doc = createEmptyDrawing(reportId, newId('drawing'))
    if (report.mainImageAssetId) {
      doc.background = {
        kind: 'image',
        imageAssetId: report.mainImageAssetId,
        opacity: 1,
        locked: true,
        offsetX: 0,
        offsetY: 0,
        scale: 1,
      }
    }
    db.drawingDocuments.push(doc)
    report.drawingDocumentId = doc.id
    report.drawingRevision = 0
    report.updatedAt = new Date().toISOString()
    touch()
    return doc
  },

  async save(doc: DrawingDocument): Promise<DrawingDocument> {
    requireActor()
    const report = reportOrThrow(doc.reportId)
    const db = getMockDb()
    if (!db.drawingDocuments) db.drawingDocuments = []
    const idx = db.drawingDocuments.findIndex((d) => d.id === doc.id)
    const next = { ...doc, updatedAt: new Date().toISOString() }
    if (idx >= 0) db.drawingDocuments[idx] = next
    else db.drawingDocuments.push(next)
    report.drawingDocumentId = next.id
    report.updatedAt = new Date().toISOString()
    touch()
    return next
  },

  /**
   * 保存结构化文档，并将合成 PNG 写入 blobStore，更新报告主图引用。
   * 不删除绘图对象；替换主图时保留 drawingDocumentId。
   */
  async saveAndApply(doc: DrawingDocument, rasterBlob: Blob): Promise<{ doc: DrawingDocument; reportId: string; rasterKey: string }> {
    requireActor()
    const saved = await this.save(doc)
    const report = reportOrThrow(doc.reportId)
    const revision = (report.drawingRevision ?? 0) + 1
    const rasterKey = blobKeyForDrawingRaster(saved.id, revision)
    await putBlob(rasterKey, rasterBlob, rasterBlob.type || 'image/png')
    report.mainImageAssetId = rasterKey
    report.pendingMainImageAssetId = rasterKey
    report.drawingDocumentId = saved.id
    report.drawingRevision = revision
    // 合成主图来自绘图，不再绑定旧截图标注
    report.sourceScreenshotId = undefined
    report.updatedAt = new Date().toISOString()
    touch()
    return { doc: saved, reportId: report.id, rasterKey }
  },
}
