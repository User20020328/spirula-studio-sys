export type {
  AuthErrorCode,
  AuthService,
  AuthSessionRow,
  AuthUser,
  LoginInput,
  SessionInfo,
  StoredUserRow,
  UserAdminService,
  UserCreateInput,
  UserRecord,
  UserRole,
  UserUpdateInput,
} from '@/services/types/auth'

export type ProjectStatus = 'active' | 'archived'

/** 事故快勘办理路径 */
export type WorkflowPath = 'rebuild_draw' | 'direct_draw' | 'direct_close'

export type HandlingStatus = 'in_progress' | 'closed'

export type WorkflowStepKey =
  | 'alarm'
  | 'confirm'
  | 'collect'
  | 'rebuild'
  | 'drawing'
  | 'sign'
  | 'close'

export interface HandlingLogEntry {
  at: string
  by: string
  action: string
  detail?: string
}

export interface AlarmPayload {
  time?: string
  place?: string
  description?: string
}

export type AlarmReceiveStatus = 'pending' | 'confirmed' | 'dismissed'

/** 警情接入记录（确认前不建案；非真实交警对接） */
export interface AlarmRecord {
  id: string
  /** 外部警情标识；与 sourceSystem 组合去重 */
  externalId?: string
  sourceSystem: string
  receivedAt: string
  accidentTime?: string
  place?: string
  description?: string
  receiveStatus: AlarmReceiveStatus
  linkedProjectId?: string
  /** 演示/人工登记，不得混入真实警情展示 */
  isDemo: boolean
  createdAt: string
  updatedAt: string
}

export interface CaseSignatureRecord {
  id: string
  projectId: string
  reportId: string
  reportRevision: number
  signerRole: string
  signerName: string
  method: 'canvas' | 'image_import'
  imageAssetId: string
  createdAt: string
  createdBy: string
}

export interface Project {
  id: string
  name: string
  code: string
  location: string
  description: string
  status: ProjectStatus
  coverUrl?: string
  primaryModelId?: string
  /** 事故发生时间（ISO）；旧数据可能缺失 */
  accidentOccurredAt?: string
  /** 承办人员展示名 */
  assigneeName?: string
  /** 办案单位（勿与报告图面单位 plan_unit 混淆） */
  handlingUnit?: string
  /** 备注 */
  notes?: string
  /** 关联警情（确认建案后） */
  alarmRecordId?: string
  workflowPath?: WorkflowPath | null
  handlingStatus?: HandlingStatus
  alarmRegisteredAt?: string
  accidentConfirmedAt?: string
  collectionConfirmedAt?: string
  closedAt?: string
  closedBy?: string
  alarmPayload?: AlarmPayload
  handlingLog?: HandlingLogEntry[]
  createdAt: string
  updatedAt: string
}

export type SourceAssetType = 'video' | 'image' | 'folder'

export interface SourceAsset {
  id: string
  projectId: string
  name: string
  type: SourceAssetType
  sizeBytes: number
  durationSec?: number
  resolution?: string
  uploadProgress: number
  status: 'pending' | 'uploading' | 'done' | 'failed'
  error?: string
  createdAt: string
}

export type DatasetStatus = 'draft' | 'processing' | 'ready' | 'failed'
export type MaskStatus = 'none' | 'processing' | 'done' | 'demo'
export type RebuildStatus = 'none' | 'queued' | 'processing' | 'success' | 'failed'
export type DatasetPreviewStatus = 'none' | 'loading' | 'ready' | 'failed'
export type DatasetQualityHint = 'trainable' | 'review' | 'failed'
export type DatasetImageStatus = 'kept' | 'excluded' | 'registered' | 'unregistered'

export type ProcessingPreset = 'quick' | 'standard' | 'fine'
export type CaptureType = 'auto' | 'phone' | 'panorama_fisheye' | 'mixed_sources'
export type InterferenceMode = 'none' | 'exclude_objects'
export type InterferenceExcludeTarget = 'person' | 'shadow' | 'hand' | 'tree'

export interface VideoRange {
  assetId: string
  startSec: number
  endSec: number
}

export interface DatasetAdvancedOverrides {
  frameMode?: 'auto' | 'custom'
  customFps?: number
  maxImages?: number
  maxEdgePx?: number
}

export interface DatasetUserConfig {
  projectId: string
  name: string
  sourceAssetIds: string[]
  videoRanges?: VideoRange[]
  captureType: CaptureType
  processingPreset: ProcessingPreset
  interference: InterferenceMode
  excludeTargets?: InterferenceExcludeTarget[]
  advancedOverrides?: DatasetAdvancedOverrides
}

export interface DatasetExecutionConfig {
  presetVersion: 1
  processingPreset: ProcessingPreset
  captureProfile: 'general' | 'phone' | 'panorama' | 'fisheye'
  frameIntervalSec: number
  maxImages: number
  maxEdgePx: number
  blurFilter: 'conservative' | 'off'
  dedupe: boolean
  maskMode: 'none' | 'demo'
  rebuildQuality: 'preview' | 'standard' | 'high'
}

export interface DatasetGenerationResult {
  inputImages: number
  keptImages: number
  excludedImages: number
  registeredImages: number
  intrinsicModelCount: number
  sparsePointCount: number
  connectedComponents: number
  totalDurationSec: number
  quality: DatasetQualityHint
  warnings: string[]
  excludeReasons?: Record<string, number>
}

export interface Dataset {
  id: string
  projectId: string
  name: string
  sourceType: string
  imageCount: number
  resolution: string
  registeredCameras: number
  intrinsicModelCount?: number
  maskStatus: MaskStatus
  rebuildStatus: RebuildStatus
  status: DatasetStatus
  userConfig?: DatasetUserConfig
  executionConfig?: DatasetExecutionConfig
  activeJobId?: string
  result?: DatasetGenerationResult
  previewStatus?: DatasetPreviewStatus
  revision?: number
  createdAt: string
  updatedAt: string
}

export interface DatasetImageRecord {
  id: string
  datasetId: string
  index: number
  status: DatasetImageStatus
  excludeReason?: string
  hasMask: boolean
  thumbLabel: string
}

export interface DatasetCameraPose {
  id: string
  position: [number, number, number]
  target: [number, number, number]
  fovDeg: number
}

export interface DatasetPreviewBundle {
  datasetId: string
  points: Float32Array
  totalPoints: number
  displayedPoints: number
  cameras: DatasetCameraPose[]
  isDemo: boolean
}

export type JobPhaseStatus = 'pending' | 'queued' | 'running' | 'success' | 'failed' | 'cancelled'

export interface DatasetJobPhase {
  id: string
  label: string
  status: JobPhaseStatus
  progress: number
  durationSec?: number
  log?: string
  error?: string
}

export interface DatasetJob {
  id: string
  projectId: string
  datasetId?: string
  status: JobPhaseStatus
  phases: DatasetJobPhase[]
  configSnapshot?: DatasetUserConfig
  userMessage?: string
  createdAt: string
  updatedAt: string
}

export type TrainingStatus = 'queued' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled'

export type {
  TrainingAlgorithm,
  TrainingConfigSnapshot,
  TrainingQualityTier,
  TrainingSpeedPreset,
  TrainingUserConfig,
} from '@/domain/trainingPresets'

/** @deprecated 仅迁移旧数据 */
export type TrainingPreset = 'preview' | 'standard' | 'quality'

import type {
  TrainingAlgorithm,
  TrainingConfigSnapshot,
  TrainingQualityTier,
  TrainingSpeedPreset,
} from '@/domain/trainingPresets'

export interface TrainingTask {
  id: string
  projectId: string
  datasetId: string
  name: string
  speedPreset: TrainingSpeedPreset
  qualityTier: TrainingQualityTier
  algorithm: TrainingAlgorithm
  /** @deprecated 使用 speedPreset */
  preset?: TrainingPreset
  status: TrainingStatus
  iterations: number
  currentIteration: number
  resourceLabel: string
  elapsedSec: number
  etaSec?: number
  loss?: number
  psnr?: number
  ssim?: number
  datasetRevision?: number
  configCustomized?: boolean
  configSnapshot: TrainingConfigSnapshot
  createdAt: string
  updatedAt: string
  /** @deprecated 使用 configSnapshot */
  config?: Record<string, number | string | boolean>
}

export interface TrainingMetric {
  taskId: string
  iteration: number
  loss: number
  psnr: number
  ssim: number
  timestamp: string
}

export interface TrainingCheckpoint {
  id: string
  taskId: string
  iteration: number
  createdAt: string
}

export type ModelFormat = 'ply' | 'splat' | 'mesh'
export type ModelSource = 'training' | 'import'

export interface ModelAsset {
  id: string
  projectId: string
  trainingTaskId?: string
  name: string
  format: ModelFormat
  sizeBytes: number
  gaussianCount?: number
  meshFaceCount?: number
  thumbnailUrl?: string
  currentVersionId?: string
  isPrimary?: boolean
  source: ModelSource
  createdAt: string
  updatedAt: string
}

export interface ModelVersion {
  id: string
  modelId: string
  label: string
  createdAt: string
  note?: string
  assetId?: string
  editManifestJson?: string
}

export interface ImageAsset {
  id: string
  projectId: string
  name: string
  blobKey: string
  source: 'upload' | 'screenshot' | 'import'
  createdAt: string
}

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface Measurement {
  id: string
  modelId: string
  pointA: Vec3
  pointB: Vec3
  screenDistance?: number
  physicalDistance?: number
  unit: string
  calibrated: boolean
  needsReview?: boolean
  createdAt: string
}

export type AnnotationType = 'point' | 'arrow' | 'text' | 'line'

export interface Annotation {
  id: string
  modelId: string
  type: AnnotationType
  position: Vec3
  endPosition?: Vec3
  text?: string
  color?: string
  visible?: boolean
  createdAt: string
}

export type VehicleAnchorStatus = 'anchored' | 'unanchored' | 'stale'

export interface VehicleRecord {
  id: string
  batchId: string
  modelId: string
  modelVersionId?: string
  vehicleType: string
  color: string
  plateText: string
  detConfidence?: number
  anchor?: Vec3
  anchorStatus: VehicleAnchorStatus
  bbox2d?: { x: number; y: number; w: number; h: number }
  plateBox2d?: { x: number; y: number; w: number; h: number }
  needsReview: boolean
  createdAt: string
  updatedAt: string
}

export interface VehicleRecognitionBatch {
  id: string
  modelId: string
  modelVersionId?: string
  captureBlobKey: string
  imageWidth: number
  imageHeight: number
  cameraSnapshot: string
  stateToken: string
  stale?: boolean
  demo?: boolean
  createdAt: string
}

export interface ScreenshotAsset {
  id: string
  projectId: string
  name?: string
  modelId?: string
  modelVersionId?: string
  imageAssetId: string
  blobKey?: string
  includeAnnotations: boolean
  calibrationState: 'none' | 'calibrated'
  cameraSnapshot?: string
  calibrationSnapshot?: string
  annotationSnapshot?: string
  createdAt: string
  previewUrl?: string
}

/** 现场记录图 | 现场实景记录图 */
export type ReportKind = 'record' | 'scene'
export type ReportTemplateId = ReportKind
export type ReportStatus = 'draft' | 'incomplete' | 'generating' | 'generated' | 'failed'

/** @deprecated 使用 kind 分字段；保留兼容旧页面 */
export interface ReportFields {
  place: string
  arrive: string
  date: string
  weather: string
  road: string
  north: string
  notes: string
  surveyor: string
  draftsperson: string
  party: string
  witness: string
  plan_unit: string
}

export type ReportFieldsMap = Record<string, string>

export interface Report {
  id: string
  projectId: string
  kind: ReportKind
  templateId: ReportTemplateId
  name: string
  code: string
  status: ReportStatus
  fields: ReportFieldsMap
  revision: number
  mainImageAssetId?: string
  sourceScreenshotId?: string
  sourceModelId?: string
  sourceModelVersionId?: string
  sourceIncomplete?: boolean
  pendingMainImageAssetId?: string
  /** 可继续编辑的绘图文档 id（与合成主图分离） */
  drawingDocumentId?: string
  drawingRevision?: number
  /** @deprecated 仅迁移读取 */
  screenshotIds?: string[]
  modelId?: string
  aiPendingFields?: string[]
  conflict?: boolean
  createdAt: string
  updatedAt: string
  thumbnailUrl?: string
  generateError?: string
}

export interface ReportDuplicateArchive {
  projectId: string
  kind: ReportKind
  report: Report
  archivedAt: string
}

export interface ReportJob {
  id: string
  reportId: string
  status: JobPhaseStatus
  progress: number
  phases: DatasetJobPhase[]
  error?: string
  updatedAt: string
}

export interface ResourceStatus {
  gpuUtilization: number
  vramUsedGb: number
  vramTotalGb: number
  storageUsedTb: number
  storageTotalTb: number
  source: 'server' | 'demo'
  updatedAt: string
}

export interface AsyncNotification {
  id: string
  title: string
  message: string
  kind: 'upload' | 'dataset' | 'training' | 'report'
  refId: string
  href: string
  read: boolean
  createdAt: string
}

export interface ProjectActivity {
  id: string
  projectId: string
  message: string
  createdAt: string
}