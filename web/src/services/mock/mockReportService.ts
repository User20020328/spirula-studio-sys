import { mergeSlots, reportKind } from '@/domain/projectReports'
import { emptyFieldsForKind, REPORT_KIND_META } from '@/domain/reportTemplates'
import { assertProjectAccess, filterByProjectAccess, requireActor } from '@/services/mock/mockAccess'
import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import { channels, jobHub } from '@/services/subscriptions/JobSubscriptionHub'
import type { Report, ReportJob, ReportKind } from '@/services/types'

const createLocks = new Set<string>()

function touch() {
  persistMockDb()
}

function findByKind(projectId: string, kind: ReportKind) {
  const db = getMockDb()
  return db.reports.find((r) => r.projectId === projectId && reportKind(r) === kind && !r.conflict) ?? null
}

function reportOrThrow(reportId: string) {
  const row = getMockDb().reports.find((r) => r.id === reportId) ?? null
  if (!row) return null
  assertProjectAccess(row.projectId)
  return row
}

export const mockReportService = {
  async list(projectId?: string) {
    requireActor()
    const db = getMockDb()
    let rows = filterByProjectAccess(db.reports.filter((r) => !r.conflict))
    if (projectId) {
      assertProjectAccess(projectId)
      rows = rows.filter((r) => r.projectId === projectId)
    }
    return rows
  },
  async get(id: string) {
    return reportOrThrow(id)
  },
  async getByProjectAndKind(projectId: string, kind: ReportKind) {
    assertProjectAccess(projectId)
    return findByKind(projectId, kind)
  },
  async getProjectSlots(projectId: string) {
    assertProjectAccess(projectId)
    const reports = await this.list(projectId)
    return mergeSlots(projectId, reports)
  },
  async getOrCreate(projectId: string, kind: ReportKind): Promise<Report> {
    assertProjectAccess(projectId)
    const lockKey = `${projectId}:${kind}`
    while (createLocks.has(lockKey)) {
      await new Promise((r) => setTimeout(r, 50))
    }
    createLocks.add(lockKey)
    try {
      const existing = findByKind(projectId, kind)
      if (existing) return existing
      const db = getMockDb()
      const project = db.projects.find((p) => p.id === projectId)
      const row: Report = {
        id: newId('report'),
        projectId,
        kind,
        templateId: kind,
        name: REPORT_KIND_META[kind].title,
        code: `RPT-${(project?.code ?? projectId).slice(0, 8)}-${kind.toUpperCase()}`,
        status: 'draft',
        fields: emptyFieldsForKind(kind),
        revision: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      // 仅安全预填地点；不串事故时间/承办人到勘查员或绘图日期
      if (project?.location?.trim()) row.fields.place = project.location.trim()
      db.reports.push(row)
      touch()
      return row
    } finally {
      createLocks.delete(lockKey)
    }
  },
  async create(report: Omit<Report, 'id' | 'createdAt' | 'updatedAt' | 'status'>) {
    assertProjectAccess(report.projectId)
    const existing = findByKind(report.projectId, report.kind ?? report.templateId)
    if (existing) return existing
    return this.getOrCreate(report.projectId, report.kind ?? report.templateId)
  },
  async update(id: string, patch: Partial<Report>) {
    const found = reportOrThrow(id)
    if (!found) throw new Error('报告不存在')
    const db = getMockDb()
    const idx = db.reports.findIndex((r) => r.id === id)
    if (idx < 0) throw new Error('报告不存在')
    const prev = db.reports[idx]
    if (patch.kind && patch.kind !== reportKind(prev)) {
      throw new Error('不能更改报告类型')
    }
    db.reports[idx] = {
      ...prev,
      ...patch,
      kind: reportKind({ ...prev, ...patch }),
      templateId: reportKind({ ...prev, ...patch }),
      updatedAt: new Date().toISOString(),
    }
    touch()
    return db.reports[idx]
  },
  async setMainImage(
    reportId: string,
    opts: { screenshotId?: string; imageAssetId?: string; clearAnnotationBinding?: boolean },
  ) {
    const report = reportOrThrow(reportId)
    if (!report) throw new Error('报告不存在')
    const db = getMockDb()
    if (opts.screenshotId) {
      const shot = db.screenshots.find((s) => s.id === opts.screenshotId)
      if (!shot || shot.projectId !== report.projectId) throw new Error('截图不属于当前项目')
      report.sourceScreenshotId = shot.id
      report.mainImageAssetId = shot.imageAssetId || shot.blobKey
      report.sourceModelId = shot.modelId
      report.sourceModelVersionId = shot.modelVersionId
    } else if (opts.imageAssetId) {
      report.mainImageAssetId = opts.imageAssetId
      report.sourceScreenshotId = undefined
    }
    if (opts.clearAnnotationBinding !== false) {
      report.pendingMainImageAssetId = report.mainImageAssetId
    }
    report.updatedAt = new Date().toISOString()
    touch()
    return report
  },
  async remove(id: string) {
    reportOrThrow(id)
    const db = getMockDb()
    db.reports = db.reports.filter((r) => r.id !== id)
    touch()
  },
  async startGenerate(reportId: string): Promise<ReportJob> {
    const report = reportOrThrow(reportId)
    if (!report) throw new Error('报告不存在')
    const db = getMockDb()
    if (report.status === 'generating') throw new Error('报告正在生成中')
    if (!report.mainImageAssetId) throw new Error('正式生成需要唯一主图')
    const job: ReportJob = {
      id: newId('rptjob'),
      reportId,
      status: 'running',
      progress: 0,
      phases: [
        { id: 'p1', label: '排版', status: 'running', progress: 10 },
        { id: 'p2', label: '嵌入主图', status: 'pending', progress: 0 },
        { id: 'p3', label: '分页', status: 'pending', progress: 0 },
        { id: 'p4', label: '完成', status: 'pending', progress: 0 },
      ],
      updatedAt: new Date().toISOString(),
    }
    db.reportJobs.push(job)
    report.status = 'generating'
    report.generateError = undefined
    report.updatedAt = new Date().toISOString()
    touch()
    simulateReportJob(job.id)
    return job
  },
  async regenerate(reportId: string) {
    const report = reportOrThrow(reportId)
    if (!report) throw new Error('报告不存在')
    report.pendingMainImageAssetId = report.mainImageAssetId
    return this.startGenerate(reportId)
  },
  async getJob(id: string) {
    return getMockDb().reportJobs.find((j) => j.id === id) ?? null
  },
}

function simulateReportJob(jobId: string) {
  const key = `report-${jobId}`
  jobHub.stopInterval(key)
  jobHub.startInterval(key, () => {
    const db = getMockDb()
    const job = db.reportJobs.find((j) => j.id === jobId)
    if (!job) return
    job.progress = Math.min(100, job.progress + 15)
    const phaseIdx = Math.min(job.phases.length - 1, Math.floor(job.progress / 25))
    job.phases.forEach((p, i) => {
      if (i < phaseIdx) {
        p.status = 'success'
        p.progress = 100
      } else if (i === phaseIdx) {
        p.status = 'running'
        p.progress = (job.progress % 25) * 4
      }
    })
    job.updatedAt = new Date().toISOString()
    const report = db.reports.find((r) => r.id === job.reportId)
    if (job.progress >= 100) {
      job.status = 'success'
      if (report) {
        const prevStatus = report.status
        report.status = 'generated'
        report.revision += 1
        if (report.pendingMainImageAssetId) {
          report.mainImageAssetId = report.pendingMainImageAssetId
          report.pendingMainImageAssetId = undefined
        }
        report.updatedAt = new Date().toISOString()
        if (prevStatus === 'failed') {
          // keep fields
        }
      }
      jobHub.stopInterval(key)
    }
    touch()
    jobHub.emit(channels.reportJob(jobId), job)
  }, 600)
}