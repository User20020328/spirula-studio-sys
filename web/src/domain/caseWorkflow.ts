import type {
  CaseSignatureRecord,
  Dataset,
  ModelAsset,
  Project,
  Report,
  SourceAsset,
  TrainingTask,
  WorkflowPath,
  WorkflowStepKey,
} from '@/services/types'

export type CaseStepState =
  | 'not_started'
  | 'in_progress'
  | 'needs_work'
  | 'done'
  | 'failed'
  | 'neutral'
  | 'not_applicable'
  | 'awaiting_path'

export interface CaseWorkflowStep {
  key: WorkflowStepKey
  label: string
  state: CaseStepState
  detail?: string
  required: boolean
}

export const CASE_STEP_STATE_LABEL: Record<CaseStepState, string> = {
  not_started: '未开始',
  in_progress: '进行中',
  needs_work: '待完善',
  done: '已完成',
  failed: '处理失败',
  neutral: '未判定',
  not_applicable: '不适用',
  awaiting_path: '待选择路径',
}

export const WORKFLOW_PATH_LABEL: Record<WorkflowPath, string> = {
  rebuild_draw: '三维重建绘图',
  direct_draw: '直接绘图',
  direct_close: '直接办结',
}

export const SHARED_STEPS: WorkflowStepKey[] = ['alarm', 'confirm', 'collect']

export const PATH_TAIL: Record<WorkflowPath, WorkflowStepKey[]> = {
  rebuild_draw: ['rebuild', 'drawing', 'sign', 'close'],
  direct_draw: ['drawing', 'sign', 'close'],
  direct_close: ['close'],
}

export const STEP_LABEL: Record<WorkflowStepKey, string> = {
  alarm: '事故报警',
  confirm: '事故确认',
  collect: '现场采集',
  rebuild: '三维重建',
  drawing: '事故绘图',
  sign: '签名',
  close: '办结',
}

export function stepsForPath(path: WorkflowPath | null | undefined): WorkflowStepKey[] {
  if (!path) return [...SHARED_STEPS]
  return [...SHARED_STEPS, ...PATH_TAIL[path]]
}

export function isStepRequired(path: WorkflowPath | null | undefined, key: WorkflowStepKey): boolean {
  return stepsForPath(path).includes(key)
}

export interface CaseWorkflowInput {
  project: Project
  assets: SourceAsset[]
  datasets: Dataset[]
  training: TrainingTask[]
  models: ModelAsset[]
  reports: Report[]
  signatures: CaseSignatureRecord[]
}

export function buildCaseWorkflow(input: CaseWorkflowInput): CaseWorkflowStep[] {
  const { project, assets, datasets, training, models, reports, signatures } = input
  const path = project.workflowPath ?? null
  const required = new Set(stepsForPath(path))

  const alarm: CaseWorkflowStep = {
    key: 'alarm',
    label: STEP_LABEL.alarm,
    required: true,
    state: project.alarmRegisteredAt || project.alarmRecordId ? 'done' : 'not_started',
    detail: project.alarmRegisteredAt
      ? '已登记（本系统）'
      : project.alarmRecordId
        ? '已关联警情'
        : '未记录',
  }

  const confirm: CaseWorkflowStep = {
    key: 'confirm',
    label: STEP_LABEL.confirm,
    required: true,
    state: project.accidentConfirmedAt ? 'done' : 'not_started',
    detail: project.accidentConfirmedAt ? '已确认并建案' : '待确认',
  }

  const hasAssets = assets.some((a) => a.status === 'done') || datasets.length > 0
  let collectState: CaseStepState = 'not_started'
  let collectDetail = '未采集'
  if (project.collectionConfirmedAt) {
    collectState = 'done'
    collectDetail = '已确认采集完成'
  } else if (hasAssets) {
    collectState = 'needs_work'
    collectDetail = '已有资料，待确认采集完成'
  }

  const collect: CaseWorkflowStep = {
    key: 'collect',
    label: STEP_LABEL.collect,
    required: true,
    state: collectState,
    detail: collectDetail,
  }

  const trainFailed = training.some((t) => t.status === 'failed')
  const trainActive = training.some((t) => t.status === 'running' || t.status === 'queued' || t.status === 'paused')
  const trainDone = training.some((t) => t.status === 'completed') || models.length > 0
  let rebuildState: CaseStepState = 'not_started'
  let rebuildDetail = '未开始'
  if (!required.has('rebuild')) {
    rebuildState = path ? 'not_applicable' : 'awaiting_path'
    rebuildDetail = path ? '本路径不适用' : '待选择路径'
  } else if (trainFailed && !trainDone) {
    rebuildState = 'failed'
    rebuildDetail = '重建失败'
  } else if (trainActive) {
    rebuildState = 'in_progress'
    rebuildDetail = '重建进行中'
  } else if (trainDone) {
    rebuildState = 'done'
    rebuildDetail = models.length ? `${models.length} 个三维成果` : '重建已完成'
  } else if (datasets.some((d) => d.status === 'ready' || d.status === 'processing')) {
    rebuildState = 'needs_work'
    rebuildDetail = '可创建重建任务'
  }

  const rebuild: CaseWorkflowStep = {
    key: 'rebuild',
    label: STEP_LABEL.rebuild,
    required: required.has('rebuild'),
    state: rebuildState,
    detail: rebuildDetail,
  }

  const hasDrawing = reports.some((r) => Boolean(r.drawingDocumentId || r.mainImageAssetId))
  let drawingState: CaseStepState = 'not_started'
  let drawingDetail = '未开始'
  if (!required.has('drawing')) {
    drawingState = path ? 'not_applicable' : 'awaiting_path'
    drawingDetail = path ? '本路径不适用' : '待选择路径'
  } else if (hasDrawing) {
    drawingState = 'done'
    drawingDetail = '已有绘图或主图'
  } else if (reports.length > 0) {
    drawingState = 'needs_work'
    drawingDetail = '已有报告，待完善绘图'
  }

  const drawing: CaseWorkflowStep = {
    key: 'drawing',
    label: STEP_LABEL.drawing,
    required: required.has('drawing'),
    state: drawingState,
    detail: drawingDetail,
  }

  let signState: CaseStepState = 'not_started'
  let signDetail = '未签名'
  if (!required.has('sign')) {
    signState = path ? 'not_applicable' : 'awaiting_path'
    signDetail = path ? '本路径不适用' : '待选择路径'
  } else if (signatures.length > 0) {
    const latestReportRev = Math.max(0, ...reports.map((r) => r.revision ?? r.drawingRevision ?? 0))
    const stale = signatures.some((s) => s.reportRevision < latestReportRev)
    signState = stale ? 'needs_work' : 'done'
    signDetail = stale ? '报告已更新，请检查签名版本' : `已有 ${signatures.length} 条签名`
  }

  const sign: CaseWorkflowStep = {
    key: 'sign',
    label: STEP_LABEL.sign,
    required: required.has('sign'),
    state: signState,
    detail: signDetail,
  }

  let closeState: CaseStepState = 'not_started'
  let closeDetail = '未办结'
  if (project.handlingStatus === 'closed' || project.closedAt) {
    closeState = 'done'
    closeDetail = '已办结（本系统）'
  } else if (!path) {
    closeState = 'awaiting_path'
    closeDetail = '待选择路径'
  }

  const close: CaseWorkflowStep = {
    key: 'close',
    label: STEP_LABEL.close,
    required: true,
    state: closeState,
    detail: closeDetail,
  }

  return [alarm, confirm, collect, rebuild, drawing, sign, close]
}

export function closeCaseChecklist(input: CaseWorkflowInput): { ok: boolean; blockers: string[]; warnings: string[] } {
  const { project } = input
  const path = project.workflowPath
  const blockers: string[] = []
  const warnings: string[] = []

  if (!path) {
    blockers.push('尚未选择办理路径')
    return { ok: false, blockers, warnings }
  }
  if (!project.accidentConfirmedAt) blockers.push('尚未确认事故并建案')
  if (path !== 'direct_close' && !project.collectionConfirmedAt) {
    blockers.push('尚未确认现场采集完成')
  }

  const steps = buildCaseWorkflow(input)
  const byKey = Object.fromEntries(steps.map((s) => [s.key, s])) as Record<WorkflowStepKey, CaseWorkflowStep>

  for (const key of PATH_TAIL[path]) {
    if (key === 'close') continue
    const step = byKey[key]
    if (!step?.required) continue
    if (step.state !== 'done') {
      blockers.push(`${STEP_LABEL[key]}未完成：${step.detail || CASE_STEP_STATE_LABEL[step.state]}`)
    }
  }

  if (byKey.sign?.state === 'needs_work') {
    warnings.push('存在签名版本可能过期的提示')
  }

  return { ok: blockers.length === 0, blockers, warnings }
}
