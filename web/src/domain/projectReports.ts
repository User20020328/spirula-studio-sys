import { MIN_REPORT_KINDS_REQUIRED, REPORT_KIND_ORDER, REPORT_KIND_META, normalizeReportKind } from '@/domain/reportTemplates'
import type { Report, ReportKind, ReportStatus } from '@/services/types'

export type SlotDisplayStatus = 'not_created' | ReportStatus

export interface ProjectReportSlot {
  kind: ReportKind
  title: string
  report: Report | null
  displayStatus: SlotDisplayStatus
}

export function reportKind(report: Report): ReportKind {
  return normalizeReportKind(report.kind ?? report.templateId)
}

export function isReportGenerated(status: SlotDisplayStatus | ReportStatus) {
  return status === 'generated'
}

export function countGeneratedReports(reports: Report[]) {
  return reports.filter((r) => r.status === 'generated' && !r.conflict).length
}

export function countCreatedReports(slots: ProjectReportSlot[]) {
  return slots.filter((s) => s.report && s.displayStatus !== 'not_created').length
}

/** 每个事故至少要求一种报告（两种类型任选其一即可） */
export function meetsMinimumReportRequirement(slots: ProjectReportSlot[]) {
  return countCreatedReports(slots) >= MIN_REPORT_KINDS_REQUIRED
}

export function mergeSlots(projectId: string, reports: Report[]): ProjectReportSlot[] {
  const byProject = reports.filter((r) => r.projectId === projectId && !r.conflict)
  return REPORT_KIND_ORDER.map((kind) => {
    const report = byProject.find((r) => reportKind(r) === kind) ?? null
    return {
      kind,
      title: REPORT_KIND_META[kind].title,
      report,
      displayStatus: report ? report.status : 'not_created',
    }
  })
}

export function canExport(report: Report) {
  return Boolean(report.mainImageAssetId?.trim())
}

export function kindStatusMap(slots: ProjectReportSlot[]): Record<ReportKind, SlotDisplayStatus> {
  return Object.fromEntries(slots.map((s) => [s.kind, s.displayStatus])) as Record<ReportKind, SlotDisplayStatus>
}
