import {
  estimateSubmissionSummary,
  resolveExecutionConfig,
  type DatasetUserConfig,
} from '@/domain/datasetPresets'
import { buildDemoPreviewBundleStable } from '@/mocks/datasetPreviewDemo'
import {
  assertProjectAccess,
  filterByProjectAccess,
  requireActor,
} from '@/services/mock/mockAccess'
import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import { channels, jobHub } from '@/services/subscriptions/JobSubscriptionHub'
import type {
  Dataset,
  DatasetImageRecord,
  DatasetImageStatus,
  DatasetJob,
  DatasetJobPhase,
  DatasetPreviewBundle,
} from '@/services/types'

const DATASET_PHASE_LABELS = [
  '整理上传',
  '抽帧筛选',
  '模糊与重复筛选',
  '可选干扰处理',
  '特征提取',
  '图像匹配',
  '稀疏重建',
  '完成',
]

const submittingLocks = new Set<string>()

function touch() {
  persistMockDb()
}

function applyJobResult(ds: Dataset, job: DatasetJob) {
  const assets = getMockDb().sourceAssets.filter((a) =>
    job.configSnapshot?.sourceAssetIds.includes(a.id),
  )
  const user = job.configSnapshot!
  const execution = resolveExecutionConfig(user, assets)
  const summary = estimateSubmissionSummary(user, assets, execution)
  const input = summary.estimatedKeepImages + 24
  const excluded = 24
  const kept = summary.estimatedKeepImages
  const registered = Math.max(8, Math.floor(kept * 0.88))

  ds.executionConfig = execution
  ds.userConfig = user
  ds.status = 'ready'
  ds.imageCount = kept
  ds.registeredCameras = registered
  ds.intrinsicModelCount = user.captureType === 'panorama_fisheye' ? 2 : 1
  ds.maskStatus = user.interference === 'none' ? 'none' : 'demo'
  ds.rebuildStatus = 'success'
  ds.previewStatus = 'ready'
  ds.resolution = `最长边 ${execution.maxEdgePx}px`
  ds.sourceType = assets.some((a) => a.type === 'video') ? '视频抽帧' : '照片'
  ds.result = {
    inputImages: input,
    keptImages: kept,
    excludedImages: excluded,
    registeredImages: registered,
    intrinsicModelCount: ds.intrinsicModelCount ?? 1,
    sparsePointCount: 18420,
    connectedComponents: 1,
    totalDurationSec: job.phases.reduce((s, p) => s + (p.durationSec ?? 0), 0),
    quality: kept < 40 ? 'review' : 'trainable',
    warnings: kept < 40 ? ['可用图像较少，建议补拍更多重叠视角。'] : [],
    excludeReasons: { 模糊: 12, 重复: 8, 过曝: 4 },
  }
  ds.updatedAt = new Date().toISOString()
  seedDatasetImages(ds.id, kept, excluded, registered)
}

function seedDatasetImages(datasetId: string, kept: number, excluded: number, registered: number) {
  const db = getMockDb()
  db.datasetImages = db.datasetImages.filter((i) => i.datasetId !== datasetId)
  const records: DatasetImageRecord[] = []
  const total = kept + excluded
  for (let i = 0; i < total; i++) {
    let status: DatasetImageStatus = 'kept'
    let excludeReason: string | undefined
    if (i >= kept) {
      status = 'excluded'
      excludeReason = i % 3 === 0 ? '模糊' : i % 3 === 1 ? '重复' : '过曝'
    } else if (i < registered) {
      status = 'registered'
    } else {
      status = 'unregistered'
    }
    records.push({
      id: `${datasetId}-img-${i}`,
      datasetId,
      index: i + 1,
      status,
      excludeReason,
      hasMask: false,
      thumbLabel: `IMG ${i + 1}`,
    })
  }
  db.datasetImages.push(...records)
}

function snapshotDatasetJob(job: DatasetJob): DatasetJob {
  return JSON.parse(JSON.stringify(job)) as DatasetJob
}

export function simulateDatasetJob(jobId: string) {
  const key = `dataset-${jobId}`
  jobHub.stopInterval(key)
  jobHub.startInterval(key, () => {
    const db = getMockDb()
    const job = db.datasetJobs.find((j) => j.id === jobId)
    if (!job || job.status === 'success' || job.status === 'failed' || job.status === 'cancelled') {
      jobHub.stopInterval(key)
      return
    }
    const runningIdx = job.phases.findIndex((p) => p.status === 'running')
    if (runningIdx < 0) return
    const phase = job.phases[runningIdx]
    phase.progress = Math.min(100, phase.progress + 10)
    if (phase.progress >= 100) {
      phase.status = 'success'
      phase.durationSec = 12 + runningIdx * 8
      if (runningIdx + 1 < job.phases.length) {
        job.phases[runningIdx + 1].status = 'running'
        job.phases[runningIdx + 1].progress = 5
      } else {
        job.status = 'success'
        job.updatedAt = new Date().toISOString()
        const ds = db.datasets.find((d) => d.id === job.datasetId)
        if (ds && job.configSnapshot) {
          applyJobResult(ds, job)
        }
        submittingLocks.delete(job.datasetId ?? '')
        jobHub.stopInterval(key)
      }
    }
    job.updatedAt = new Date().toISOString()
    touch()
    jobHub.emit(channels.datasetJob(jobId), snapshotDatasetJob(job))
  }, 600)
}

function datasetOrThrow(datasetId: string) {
  const row = getMockDb().datasets.find((d) => d.id === datasetId) ?? null
  if (!row) return null
  assertProjectAccess(row.projectId)
  return row
}

function datasetJobOrThrow(jobId: string) {
  const job = getMockDb().datasetJobs.find((j) => j.id === jobId)
  if (!job) throw new Error('任务不存在')
  assertProjectAccess(job.projectId)
  return job
}

export const mockDatasetService = {
  async list(projectId?: string) {
    requireActor()
    const db = getMockDb()
    let rows = filterByProjectAccess(db.datasets)
    if (projectId) {
      assertProjectAccess(projectId)
      rows = rows.filter((d) => d.projectId === projectId)
    }
    return rows
  },

  async listWithProject() {
    requireActor()
    const db = getMockDb()
  return filterByProjectAccess(db.datasets).map((d) => {
      const project = db.projects.find((p) => p.id === d.projectId)
      return { dataset: d, projectName: project?.name ?? d.projectId }
    })
  },

  async get(id: string) {
    const db = getMockDb()
    const ds = datasetOrThrow(id)
    if (ds?.status === 'ready' && ds.result) {
      if (!db.datasetImages.some((i) => i.datasetId === id)) {
        seedDatasetImages(id, ds.result.keptImages, ds.result.excludedImages, ds.result.registeredImages)
        touch()
      }
    }
    return ds
  },

  async createDraft(projectId: string, name: string, config?: Partial<DatasetUserConfig>) {
    assertProjectAccess(projectId)
    const db = getMockDb()
    const dataset: Dataset = {
      id: newId('ds'),
      projectId,
      name,
      sourceType: '待定义',
      imageCount: 0,
      resolution: '—',
      registeredCameras: 0,
      maskStatus: 'none',
      rebuildStatus: 'none',
      status: 'draft',
      revision: 1,
      previewStatus: 'none',
      userConfig: config
        ? {
            projectId,
            name,
            sourceAssetIds: config.sourceAssetIds ?? [],
            captureType: config.captureType ?? 'auto',
            processingPreset: config.processingPreset ?? 'standard',
            interference: config.interference ?? 'none',
            excludeTargets: config.excludeTargets,
            videoRanges: config.videoRanges,
            advancedOverrides: config.advancedOverrides,
          }
        : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    db.datasets.unshift(dataset)
    touch()
    return dataset
  },

  async updateDraft(datasetId: string, patch: { name?: string; userConfig?: DatasetUserConfig }) {
    const ds = datasetOrThrow(datasetId)
    if (!ds) throw new Error('数据集不存在')
    if (patch.name) ds.name = patch.name
    if (patch.userConfig) ds.userConfig = patch.userConfig
    ds.updatedAt = new Date().toISOString()
    touch()
    return ds
  },

  async createOrUpdateDraft(projectId: string, name: string, config: DatasetUserConfig, datasetId?: string) {
    if (datasetId) {
      const existing = await this.get(datasetId)
      if (existing) return this.updateDraft(datasetId, { name, userConfig: config })
    }
    return this.createDraft(projectId, name, config)
  },

  async startGenerationJob(_projectId: string, datasetId: string) {
    return this.startJobWithConfig(datasetId, null)
  },

  async startJobWithConfig(datasetId: string, config: DatasetUserConfig | null) {
    const lockKey = `submitting:${datasetId}`
    if (submittingLocks.has(lockKey)) {
      throw new Error('任务正在提交，请勿重复点击')
    }
    const ds = datasetOrThrow(datasetId)
    if (!ds) throw new Error('数据集不存在')
    const db = getMockDb()

    const userConfig = config ?? ds.userConfig
    if (!userConfig?.sourceAssetIds?.length) {
      throw new Error('请先上传并选择素材')
    }

    const running = db.datasetJobs.find(
      (j) => j.datasetId === datasetId && (j.status === 'running' || j.status === 'queued'),
    )
    if (running) return running

    submittingLocks.add(lockKey)
    const phases: DatasetJobPhase[] = DATASET_PHASE_LABELS.map((label, i) => ({
      id: `ph-${i}`,
      label,
      status: i === 0 ? 'running' : 'pending',
      progress: i === 0 ? 8 : 0,
    }))
    const job: DatasetJob = {
      id: newId('dsjob'),
      projectId: ds.projectId,
      datasetId,
      status: 'running',
      phases,
      configSnapshot: { ...userConfig, name: ds.name, projectId: ds.projectId },
      userMessage: undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    db.datasetJobs.push(job)
    ds.status = 'processing'
    ds.rebuildStatus = 'processing'
    ds.previewStatus = 'loading'
    ds.activeJobId = job.id
    ds.userConfig = job.configSnapshot
    ds.updatedAt = new Date().toISOString()
    touch()
    simulateDatasetJob(job.id)
    submittingLocks.delete(lockKey)
    return job
  },

  async getJob(id: string) {
    const job = getMockDb().datasetJobs.find((j) => j.id === id) ?? null
    if (!job) return null
    assertProjectAccess(job.projectId)
    return job
  },

  async getJobForDataset(datasetId: string) {
    datasetOrThrow(datasetId)
    const db = getMockDb()
    const ds = db.datasets.find((d) => d.id === datasetId)
    if (ds?.activeJobId) {
      return db.datasetJobs.find((j) => j.id === ds.activeJobId) ?? null
    }
    return (
      db.datasetJobs
        .filter((j) => j.datasetId === datasetId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
    )
  },

  async cancelJob(jobId: string) {
    const job = datasetJobOrThrow(jobId)
    const db = getMockDb()
    job.status = 'cancelled'
    job.userMessage = '任务已取消'
    job.updatedAt = new Date().toISOString()
    for (const p of job.phases) {
      if (p.status === 'running' || p.status === 'pending' || p.status === 'queued') {
        p.status = 'cancelled'
      }
    }
    jobHub.stopInterval(`dataset-${jobId}`)
    const ds = db.datasets.find((d) => d.id === job.datasetId)
    if (ds) {
      if (ds.status === 'processing') {
        ds.status = 'draft'
        ds.rebuildStatus = 'none'
        ds.previewStatus = 'none'
      }
      if (ds.activeJobId === jobId) ds.activeJobId = undefined
    }
    touch()
    const snapshot = snapshotDatasetJob(job)
    jobHub.emit(channels.datasetJob(jobId), snapshot)
    return snapshot
  },

  async retryPhase(jobId: string, phaseId: string) {
    const job = datasetJobOrThrow(jobId)
    const phase = job.phases.find((p) => p.id === phaseId)
    if (phase) {
      phase.status = 'running'
      phase.progress = 0
      phase.error = undefined
      job.status = 'running'
      job.updatedAt = new Date().toISOString()
      touch()
      simulateDatasetJob(jobId)
    }
    return job
  },

  async listImages(datasetId: string, filter?: DatasetImageStatus | 'all') {
    datasetOrThrow(datasetId)
    const db = getMockDb()
    let rows = db.datasetImages.filter((i) => i.datasetId === datasetId)
    if (filter && filter !== 'all') rows = rows.filter((i) => i.status === filter)
    return rows
  },

  async getPreview(datasetId: string): Promise<DatasetPreviewBundle | null> {
    const ds = await this.get(datasetId)
    if (!ds || ds.status !== 'ready') return null
    if (ds.previewStatus === 'failed') return null
    if (ds.previewStatus !== 'ready') return null
    return buildDemoPreviewBundleStable(datasetId)
  },

  async retryPreview(datasetId: string) {
    const ds = await this.get(datasetId)
    if (!ds || ds.status !== 'ready') throw new Error('数据集未完成')
    ds.previewStatus = 'ready'
    touch()
    return this.getPreview(datasetId)
  },

  async remove(datasetId: string) {
    datasetOrThrow(datasetId)
    const db = getMockDb()
    const jobs = db.datasetJobs.filter((j) => j.datasetId === datasetId)
    for (const j of jobs) {
      if (j.status === 'running') jobHub.stopInterval(`dataset-${j.id}`)
    }
    db.datasetJobs = db.datasetJobs.filter((j) => j.datasetId !== datasetId)
    db.datasetImages = db.datasetImages.filter((i) => i.datasetId !== datasetId)
    db.datasets = db.datasets.filter((d) => d.id !== datasetId)
    touch()
  },

  async reprocess(datasetId: string, config: DatasetUserConfig) {
    const ds = datasetOrThrow(datasetId)
    if (!ds) throw new Error('数据集不存在')
    const db = getMockDb()
    const inUse = db.trainingTasks.some(
      (t) => t.datasetId === datasetId && (t.status === 'running' || t.status === 'completed'),
    )
    ds.revision = (ds.revision ?? 1) + 1
    if (inUse) {
      return this.createDraft(ds.projectId, `${ds.name} 重新处理 v${ds.revision}`, config)
    }
    ds.userConfig = config
    ds.status = 'draft'
    ds.previewStatus = 'none'
    ds.result = undefined
    ds.updatedAt = new Date().toISOString()
    touch()
    return ds
  },
}