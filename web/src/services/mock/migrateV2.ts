import {
  DEFAULT_TRAIN_ROBUSTNESS,
  legacyPresetToSpeed,
  resolveTrainingConfig,
  type TrainingAlgorithm,
  type TrainingSpeedPreset,
} from '@/domain/trainingPresets'
import type { MockDatabase } from '@/services/mock/mockDb'
import type { Report, TrainingTask } from '@/services/types'
import { REPORT_KIND_ORDER, normalizeReportKind } from '@/domain/reportTemplates'
import { blobKeyForScreenshot } from '@/services/persistence/blobStore'

function ensureTrainingTaskShape(t: TrainingTask) {
  const legacy = t.preset
  const speed: TrainingSpeedPreset = t.speedPreset ?? (legacy ? legacyPresetToSpeed(legacy) : 'balanced')
  const algorithm: TrainingAlgorithm = t.algorithm ?? '3dgs'
  const snap =
    t.configSnapshot ??
    resolveTrainingConfig({
      speedPreset: speed,
      algorithm,
      numIterations: t.iterations,
      shDegree: typeof t.config?.shDegree === 'number' ? t.config.shDegree : undefined,
      trainResolutionMode:
        t.config?.imageScale === 2 ? 'downsample_2' : t.config?.imageScale === 4 ? 'downsample_4' : 'original',
    })
  t.speedPreset = speed
  t.qualityTier = snap.quality
  t.algorithm = snap.primitive
  t.iterations = snap.num_iterations
  if (snap.ppisp_color_correction == null) snap.ppisp_color_correction = true
  if (!snap.float_suppression) snap.float_suppression = DEFAULT_TRAIN_ROBUSTNESS
  if (!snap.interference_robustness) snap.interference_robustness = DEFAULT_TRAIN_ROBUSTNESS
  t.configSnapshot = snap
  t.configCustomized = snap.configCustomized
}

export function migrateTrainingTasks(db: MockDatabase) {
  for (const t of db.trainingTasks) ensureTrainingTaskShape(t)
}

function kindOf(r: Report) {
  return normalizeReportKind(r.kind ?? r.templateId)
}

export function migrateReportsV2(db: MockDatabase) {
  migrateTrainingTasks(db)
  if (!db.reportDuplicates) db.reportDuplicates = []
  if (!db.imageAssets) db.imageAssets = []
  if (!db.activities) db.activities = []

  for (const r of db.reports) {
    r.kind = kindOf(r)
    r.templateId = r.kind
    if (r.name === '现场实景俯瞰报告' || r.name === '现场三维重建报告') r.name = '现场实景记录图'
    if (r.name === '现场平面示意图报告') r.name = '现场记录图'
    r.revision = r.revision ?? 0
    if (r.screenshotIds?.length && !r.sourceScreenshotId) {
      r.sourceScreenshotId = r.screenshotIds[0]
      const shot = db.screenshots.find((s) => s.id === r.screenshotIds![0])
      if (shot) {
        r.mainImageAssetId = shot.imageAssetId || shot.blobKey || blobKeyForScreenshot(shot.id)
        r.sourceModelId = r.sourceModelId ?? shot.modelId
        r.sourceModelVersionId = r.sourceModelVersionId ?? shot.modelVersionId
      }
    }
    if (r.modelId && !r.sourceModelId) r.sourceModelId = r.modelId
    if (typeof r.fields === 'object' && !Array.isArray(r.fields)) {
      // already map
    }
  }

  const grouped = new Map<string, Report[]>()
  for (const r of db.reports) {
    const key = `${r.projectId}:${kindOf(r)}`
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key)!.push(r)
  }

  const keep: Report[] = []
  for (const [, list] of grouped) {
    if (list.length === 1) {
      keep.push(list[0])
      continue
    }
    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    const primary = list[0]
    primary.conflict = false
    keep.push(primary)
    for (const dup of list.slice(1)) {
      dup.conflict = true
      db.reportDuplicates.push({
        projectId: dup.projectId,
        kind: kindOf(dup),
        report: dup,
        archivedAt: new Date().toISOString(),
      })
    }
  }
  db.reports = keep

  for (const p of db.projects) {
    if (!p.primaryModelId) {
      const m = db.models.find((x) => x.projectId === p.id)
      if (m) {
        p.primaryModelId = m.id
        m.isPrimary = true
      }
    }
  }

  for (const m of db.models) {
    if (!m.source) m.source = m.trainingTaskId ? 'training' : 'import'
    if (!m.currentVersionId) {
      const v = db.modelVersions.find((v) => v.modelId === m.id)
      if (v) m.currentVersionId = v.id
    }
    if (!m.updatedAt) m.updatedAt = m.createdAt
  }

  for (const s of db.screenshots) {
    if (!s.imageAssetId) {
      s.imageAssetId = s.blobKey ?? `img:${s.id}`
    }
  }

  // ensure seed slots shape (no duplicate kinds per project)
  for (const p of db.projects) {
    for (const kind of REPORT_KIND_ORDER) {
      const existing = db.reports.filter((r) => r.projectId === p.id && kindOf(r) === kind && !r.conflict)
      if (existing.length > 1) {
        // already handled
      }
    }
  }
}