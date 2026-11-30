import {
  assertAdmin,
  assertProjectAccess,
  filterByProjectAccess,
  filterProjects,
  requireActor,
} from '@/services/mock/mockAccess'
import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import { channels, jobHub } from '@/services/subscriptions/JobSubscriptionHub'
import { countGeneratedReports, kindStatusMap, mergeSlots } from '@/domain/projectReports'
import { mockReportService } from '@/services/mock/mockReportService'
import { suggestModelName } from '@/domain/defaultNames'
import { mockDatasetService, simulateDatasetJob } from '@/services/mock/mockDatasetService'
import { mockVehicleService } from '@/services/mock/mockVehicleService'
import { mockDrawingService } from '@/services/mock/mockDrawingService'
import { mockSceneDrawingService } from '@/services/mock/mockSceneDrawingService'
import { mockAlarmService } from '@/services/mock/mockAlarmService'
import { mockSignatureService } from '@/services/mock/mockSignatureService'
import type {
  HandlingLogEntry,
  ModelAsset,
  ModelVersion,
  Project,
  ResourceStatus,
  ScreenshotAsset,
  SourceAsset,
  TrainingCheckpoint,
  TrainingMetric,
  TrainingTask,
  WorkflowPath,
} from '@/services/types'

function touch() {
  persistMockDb()
}

export const mockResourceService = {
  async getStatus(): Promise<ResourceStatus> {
    requireActor()
    return {
      gpuUtilization: 72,
      vramUsedGb: 21.4,
      vramTotalGb: 24,
      storageUsedTb: 3.2,
      storageTotalTb: 8,
      source: 'demo',
      updatedAt: new Date().toISOString(),
    }
  },
}

export const mockProjectService = {
  async list(): Promise<Project[]> {
    requireActor()
    return filterProjects([...getMockDb().projects])
  },
  async listWithSummary() {
    requireActor()
    const db = getMockDb()
    return filterProjects(db.projects).map((project) => {
      const projectReports = db.reports.filter((r) => r.projectId === project.id && !r.conflict)
      const slots = mergeSlots(project.id, projectReports)
      return {
        project,
        modelCount: db.models.filter((m) => m.projectId === project.id).length,
        reportsGeneratedCount: countGeneratedReports(projectReports),
        kindStatus: kindStatusMap(slots),
        updatedAt: project.updatedAt,
      }
    })
  },
  async setPrimaryModel(projectId: string, modelId: string) {
    assertProjectAccess(projectId)
    const db = getMockDb()
    db.models.filter((m) => m.projectId === projectId).forEach((m) => {
      m.isPrimary = m.id === modelId
    })
    const p = db.projects.find((x) => x.id === projectId)
    if (p) {
      p.primaryModelId = modelId
      p.updatedAt = new Date().toISOString()
    }
    touch()
  },
  async get(id: string) {
    const row = getMockDb().projects.find((p) => p.id === id) ?? null
    if (!row) return null
    assertProjectAccess(id)
    return row
  },
  async getActivities(projectId: string) {
    assertProjectAccess(projectId)
    return getMockDb().activities.filter((a) => a.projectId === projectId)
  },
  async create(input: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'status'>) {
    assertAdmin()
    const db = getMockDb()
    const project: Project = {
      ...input,
      id: newId('proj'),
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    db.projects.unshift(project)
    touch()
    return project
  },
  async update(id: string, patch: Partial<Project>) {
    assertProjectAccess(id)
    const db = getMockDb()
    const idx = db.projects.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('案件不存在')
    db.projects[idx] = { ...db.projects[idx], ...patch, updatedAt: new Date().toISOString() }
    touch()
    return db.projects[idx]
  },
  async archive(id: string) {
    return this.update(id, { status: 'archived' })
  },
  async remove(id: string) {
    assertAdmin()
    assertProjectAccess(id)
    const db = getMockDb()
    db.projects = db.projects.filter((p) => p.id !== id)
    touch()
  },
  async impact(id: string) {
    assertProjectAccess(id)
    const db = getMockDb()
    return {
      datasets: db.datasets.filter((d) => d.projectId === id).length,
      training: db.trainingTasks.filter((t) => t.projectId === id).length,
      models: db.models.filter((m) => m.projectId === id).length,
      reports: db.reports.filter((r) => r.projectId === id).length,
    }
  },

  async appendHandlingLog(id: string, entry: Omit<HandlingLogEntry, 'at'> & { at?: string }) {
    assertProjectAccess(id)
    const db = getMockDb()
    const idx = db.projects.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('案件不存在')
    const p = db.projects[idx]
    const log: HandlingLogEntry = {
      at: entry.at ?? new Date().toISOString(),
      by: entry.by,
      action: entry.action,
      detail: entry.detail,
    }
    p.handlingLog = [log, ...(p.handlingLog ?? [])]
    p.updatedAt = new Date().toISOString()
    touch()
    return p
  },

  async setWorkflowPath(id: string, path: WorkflowPath, actorName: string) {
    assertProjectAccess(id)
    const db = getMockDb()
    const idx = db.projects.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('案件不存在')
    const p = db.projects[idx]
    const prev = p.workflowPath
    p.workflowPath = path
    p.handlingStatus = p.handlingStatus ?? 'in_progress'
    p.updatedAt = new Date().toISOString()
    p.handlingLog = [
      {
        at: p.updatedAt,
        by: actorName,
        action: 'set_workflow_path',
        detail: prev && prev !== path ? `由 ${prev} 切换为 ${path}` : `选择 ${path}`,
      },
      ...(p.handlingLog ?? []),
    ]
    touch()
    return p
  },

  async registerAlarm(
    id: string,
    payload: { time?: string; place?: string; description?: string },
    actorName: string,
  ) {
    assertProjectAccess(id)
    const db = getMockDb()
    const idx = db.projects.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('案件不存在')
    const p = db.projects[idx]
    const now = new Date().toISOString()
    p.alarmRegisteredAt = p.alarmRegisteredAt ?? now
    p.alarmPayload = { ...p.alarmPayload, ...payload }
    if (payload.place?.trim()) p.location = payload.place.trim()
    if (payload.time?.trim()) p.accidentOccurredAt = payload.time.trim()
    if (payload.description?.trim()) p.description = payload.description.trim()
    p.updatedAt = now
    p.handlingLog = [
      { at: now, by: actorName, action: 'register_alarm', detail: '本系统登记报警' },
      ...(p.handlingLog ?? []),
    ]
    touch()
    return p
  },

  async confirmAccident(id: string, actorName: string) {
    assertProjectAccess(id)
    const db = getMockDb()
    const idx = db.projects.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('案件不存在')
    const p = db.projects[idx]
    if (p.accidentConfirmedAt) return p
    const now = new Date().toISOString()
    p.accidentConfirmedAt = now
    p.handlingStatus = p.handlingStatus ?? 'in_progress'
    p.updatedAt = now
    p.handlingLog = [
      { at: now, by: actorName, action: 'confirm_accident', detail: '人工确认事故信息' },
      ...(p.handlingLog ?? []),
    ]
    touch()
    return p
  },

  async confirmCollection(id: string, actorName: string) {
    assertProjectAccess(id)
    const db = getMockDb()
    const idx = db.projects.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('案件不存在')
    const p = db.projects[idx]
    if (p.collectionConfirmedAt) return p
    const now = new Date().toISOString()
    p.collectionConfirmedAt = now
    p.updatedAt = now
    p.handlingLog = [
      { at: now, by: actorName, action: 'confirm_collection', detail: '确认现场采集完成' },
      ...(p.handlingLog ?? []),
    ]
    touch()
    return p
  },

  async closeCase(id: string, actorName: string) {
    assertProjectAccess(id)
    const db = getMockDb()
    const idx = db.projects.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('案件不存在')
    const p = db.projects[idx]
    if (p.handlingStatus === 'closed') return p
    const now = new Date().toISOString()
    p.handlingStatus = 'closed'
    p.closedAt = now
    p.closedBy = actorName
    p.updatedAt = now
    p.handlingLog = [
      { at: now, by: actorName, action: 'close_case', detail: '本系统办结（未同步外部交警系统）' },
      ...(p.handlingLog ?? []),
    ]
    touch()
    return p
  },
}

export { mockDatasetService }

const trainingCreateLocks = new Set<string>()

function trainingTaskOrThrow(taskId: string) {
  const task = getMockDb().trainingTasks.find((t) => t.id === taskId) ?? null
  if (!task) return null
  assertProjectAccess(task.projectId)
  return task
}

export const mockTrainingService = {
  async list(projectId?: string) {
    requireActor()
    const db = getMockDb()
    let rows = filterByProjectAccess(db.trainingTasks)
    if (projectId) {
      assertProjectAccess(projectId)
      rows = rows.filter((t) => t.projectId === projectId)
    }
    return rows
  },
  async get(id: string) {
    return trainingTaskOrThrow(id)
  },
  async create(input: {
    projectId: string
    datasetId: string
    name: string
    speedPreset: TrainingTask['speedPreset']
    algorithm: TrainingTask['algorithm']
    configSnapshot: TrainingTask['configSnapshot']
    datasetRevision?: number
    configCustomized?: boolean
  }) {
    assertProjectAccess(input.projectId)
    const lockKey = `training-create:${input.projectId}:${input.datasetId}:${input.name}`
    if (trainingCreateLocks.has(lockKey)) {
      throw new Error('任务正在创建，请勿重复提交')
    }
    trainingCreateLocks.add(lockKey)
    try {
      const db = getMockDb()
      const snap = input.configSnapshot
      const task: TrainingTask = {
        id: newId('train'),
        projectId: input.projectId,
        datasetId: input.datasetId,
        name: input.name,
        speedPreset: input.speedPreset,
        qualityTier: snap.quality,
        algorithm: snap.primitive,
        status: 'queued',
        iterations: snap.num_iterations,
        currentIteration: 0,
        resourceLabel: 'GPU-0 · 演示节点',
        elapsedSec: 0,
        datasetRevision: input.datasetRevision,
        configCustomized: input.configCustomized ?? snap.configCustomized,
        configSnapshot: snap,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      db.trainingTasks.unshift(task)
      touch()
      setTimeout(() => startTrainingSimulation(task.id), 500)
      return task
    } finally {
      setTimeout(() => trainingCreateLocks.delete(lockKey), 2000)
    }
  },
  async metrics(taskId: string): Promise<TrainingMetric[]> {
    trainingTaskOrThrow(taskId)
    return getMockDb().metrics.filter((m) => m.taskId === taskId)
  },
  async checkpoints(taskId: string): Promise<TrainingCheckpoint[]> {
    trainingTaskOrThrow(taskId)
    return getMockDb().checkpoints.filter((c) => c.taskId === taskId)
  },
  async stop(id: string) {
    const db = getMockDb()
    const task = trainingTaskOrThrow(id) ?? db.trainingTasks.find((t) => t.id === id)
    if (task) {
      task.status = 'cancelled'
      task.updatedAt = new Date().toISOString()
      jobHub.stopInterval(`training-${id}`)
      touch()
    }
    return task
  },
  subscribe(taskId: string, cb: (task: TrainingTask) => void) {
    return jobHub.subscribe(channels.trainingTask(taskId), cb)
  },
  async remove(id: string) {
    const db = getMockDb()
    const task = trainingTaskOrThrow(id) ?? db.trainingTasks.find((t) => t.id === id)
    if (task?.status === 'running') {
      jobHub.stopInterval(`training-${id}`)
    }
    db.trainingTasks = db.trainingTasks.filter((t) => t.id !== id)
    db.metrics = db.metrics.filter((m) => m.taskId !== id)
    db.checkpoints = db.checkpoints.filter((c) => c.taskId !== id)
    touch()
  },
}

function startTrainingSimulation(taskId: string) {
  const db = getMockDb()
  const task = db.trainingTasks.find((t) => t.id === taskId)
  if (!task) return
  task.status = 'running'
  touch()
  const key = `training-${taskId}`
  jobHub.stopInterval(key)
  jobHub.startInterval(key, () => {
    const t = getMockDb().trainingTasks.find((x) => x.id === taskId)
    if (!t || t.status !== 'running') {
      jobHub.stopInterval(key)
      return
    }
    const step = t.speedPreset === 'fast' ? 120 : t.speedPreset === 'balanced' ? 80 : 40
    t.currentIteration = Math.min(t.iterations, t.currentIteration + step)
    t.elapsedSec += 3
    const progress = t.currentIteration / t.iterations
    t.loss = 0.4 * Math.exp(-3 * progress) + 0.012
    t.psnr = 18 + 13 * progress
    t.ssim = 0.55 + 0.4 * progress
    t.etaSec = Math.max(0, Math.floor(((t.iterations - t.currentIteration) / step) * 3))
    t.updatedAt = new Date().toISOString()
    if (t.currentIteration % 500 === 0) {
      getMockDb().metrics.push({
        taskId,
        iteration: t.currentIteration,
        loss: t.loss,
        psnr: t.psnr,
        ssim: t.ssim!,
        timestamp: t.updatedAt,
      })
    }
    if (t.currentIteration >= t.iterations) {
      t.status = 'completed'
      jobHub.stopInterval(key)
      const model: ModelAsset = {
        id: newId('model'),
        projectId: t.projectId,
        trainingTaskId: t.id,
        name: suggestModelName(t.name),
        format: 'splat',
        sizeBytes: 800_000_000,
        gaussianCount: 6_000_000,
        source: 'training',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      getMockDb().models.unshift(model)
      getMockDb().modelVersions.push({
        id: newId('mv'),
        modelId: model.id,
        label: 'v1.0 训练输出',
        createdAt: model.createdAt,
      })
    }
    touch()
    jobHub.emit(channels.trainingTask(taskId), t)
  }, 1200)
}

// resume running tasks on load
;(function resumeRunningTraining() {
  const db = getMockDb()
  db.trainingTasks.filter((t) => t.status === 'running').forEach((t) => startTrainingSimulation(t.id))
  db.datasetJobs.filter((j) => j.status === 'running').forEach((j) => simulateDatasetJob(j.id))
})()

function modelOrThrow(modelId: string) {
  const row = getMockDb().models.find((m) => m.id === modelId) ?? null
  if (!row) return null
  assertProjectAccess(row.projectId)
  return row
}

export const mockModelService = {
  async list(projectId?: string) {
    requireActor()
    const db = getMockDb()
    let rows = filterByProjectAccess(db.models)
    if (projectId) {
      assertProjectAccess(projectId)
      rows = rows.filter((m) => m.projectId === projectId)
    }
    return rows
  },
  async get(id: string) {
    return modelOrThrow(id)
  },
  async getByTrainingTask(trainingTaskId: string) {
    const task = trainingTaskOrThrow(trainingTaskId)
    if (!task) return null
    return getMockDb().models.find((m) => m.trainingTaskId === trainingTaskId) ?? null
  },
  async versions(modelId: string): Promise<ModelVersion[]> {
    modelOrThrow(modelId)
    return getMockDb().modelVersions.filter((v) => v.modelId === modelId)
  },
  async saveVersion(modelId: string, label: string, editManifestJson?: string) {
    modelOrThrow(modelId)
    const db = getMockDb()
    const version: ModelVersion = {
      id: newId('mv'),
      modelId,
      label,
      createdAt: new Date().toISOString(),
      editManifestJson,
    }
    db.modelVersions.push(version)
    const asset = db.models.find((m) => m.id === modelId)
    if (asset) {
      asset.currentVersionId = version.id
      asset.updatedAt = new Date().toISOString()
    }
    touch()
    return version
  },
  async remove(id: string) {
    modelOrThrow(id)
    const db = getMockDb()
    db.models = db.models.filter((m) => m.id !== id)
    touch()
  },
  async saveScreenshot(shot: ScreenshotAsset) {
    assertProjectAccess(shot.projectId)
    const db = getMockDb()
    if (!shot.imageAssetId) shot.imageAssetId = shot.blobKey ?? `img:${shot.id}`
    if (!shot.name) shot.name = `截图 ${shot.id.slice(-6)}`
    db.screenshots.push(shot)
    db.activities.push({
      id: newId('act'),
      projectId: shot.projectId,
      message: `保存截图 ${shot.name}`,
      createdAt: shot.createdAt,
    })
    touch()
    return shot
  },
  async screenshots(projectId?: string) {
    requireActor()
    const db = getMockDb()
    const rows = filterByProjectAccess(db.screenshots)
    return projectId ? rows.filter((s) => s.projectId === projectId) : rows
  },
  async getScreenshot(id: string) {
    const row = getMockDb().screenshots.find((s) => s.id === id) ?? null
    if (!row) return null
    assertProjectAccess(row.projectId)
    return row
  },
}

export { mockReportService }

export const mockUploadService = {
  async listAssets(projectId: string): Promise<SourceAsset[]> {
    assertProjectAccess(projectId)
    return getMockDb().sourceAssets.filter((a) => a.projectId === projectId)
  },
  async addMockUpload(projectId: string, fileName: string, sizeBytes: number, type: SourceAsset['type']) {
    assertProjectAccess(projectId)
    const db = getMockDb()
    const asset: SourceAsset = {
      id: newId('asset'),
      projectId,
      name: fileName,
      type,
      sizeBytes,
      uploadProgress: 0,
      status: 'uploading',
      createdAt: new Date().toISOString(),
    }
    db.sourceAssets.push(asset)
    touch()
    const key = `upload-${asset.id}`
    jobHub.startInterval(key, () => {
      asset.uploadProgress = Math.min(100, asset.uploadProgress + 12)
      if (asset.uploadProgress >= 100) {
        asset.status = 'done'
        jobHub.stopInterval(key)
      }
      touch()
    }, 400)
    if (type === 'video' && !asset.durationSec) asset.durationSec = 60 + (sizeBytes % 120)
    return asset
  },
  async removeAsset(assetId: string) {
    const db = getMockDb()
    const asset = db.sourceAssets.find((a) => a.id === assetId)
    if (asset) assertProjectAccess(asset.projectId)
    db.sourceAssets = db.sourceAssets.filter((a) => a.id !== assetId)
    jobHub.stopInterval(`upload-${assetId}`)
    touch()
  },
}

export const mockServices = {
  projects: mockProjectService,
  datasets: mockDatasetService,
  training: mockTrainingService,
  models: mockModelService,
  reports: mockReportService,
  uploads: mockUploadService,
  resources: mockResourceService,
  vehicles: mockVehicleService,
  drawings: mockDrawingService,
  sceneDrawings: mockSceneDrawingService,
  alarms: mockAlarmService,
  signatures: mockSignatureService,
}