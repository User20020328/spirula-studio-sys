import type { Dataset, ModelAsset, Report, SourceAsset, TrainingTask } from '@/services/types'

/** 本案现场处理步骤状态（与案件办理状态分离） */
export type CaseStepState = 'not_started' | 'in_progress' | 'needs_work' | 'done' | 'failed' | 'neutral'

export interface CaseProgressStep {
  key: 'assets' | 'rebuild' | 'drawing' | 'report'
  label: string
  state: CaseStepState
  detail?: string
}

export const CASE_STEP_STATE_LABEL: Record<CaseStepState, string> = {
  not_started: '未开始',
  in_progress: '进行中',
  needs_work: '待完善',
  done: '已完成',
  failed: '处理失败',
  neutral: '未判定',
}

/**
 * 根据关联资源判断本案四步进度。
 * 示意场景 / 预览失败不作为完成依据；无可靠信号时返回 not_started 或 neutral。
 */
export function buildCaseProgress(opts: {
  assets: SourceAsset[]
  datasets: Dataset[]
  training: TrainingTask[]
  models: ModelAsset[]
  reports: Report[]
}): CaseProgressStep[] {
  const { assets, datasets, training, models, reports } = opts

  const assetDone = assets.some((a) => a.status === 'done')
  const assetFailed = assets.some((a) => a.status === 'failed')
  const assetActive = assets.some((a) => a.status === 'uploading' || a.status === 'pending')
  const dsReady = datasets.some((d) => d.status === 'ready')
  const dsActive = datasets.some((d) => d.status === 'processing')
  const dsFailed = datasets.some((d) => d.status === 'failed')

  let assetsState: CaseStepState = 'not_started'
  let assetsDetail: string | undefined
  if (assets.length === 0 && datasets.length === 0) {
    assetsState = 'not_started'
  } else if (assetFailed || dsFailed) {
    assetsState = 'failed'
    assetsDetail = '存在失败的资料或数据集'
  } else if (assetActive || dsActive) {
    assetsState = 'in_progress'
  } else if (assetDone || dsReady) {
    assetsState = 'done'
    assetsDetail = dsReady ? '含就绪重建数据集' : '已有现场资料'
  } else if (assets.length > 0 || datasets.length > 0) {
    assetsState = 'needs_work'
    assetsDetail = '资料未就绪'
  }

  const trainFailed = training.some((t) => t.status === 'failed')
  const trainActive = training.some((t) => t.status === 'running' || t.status === 'queued' || t.status === 'paused')
  const trainDone = training.some((t) => t.status === 'completed') || models.length > 0

  let rebuildState: CaseStepState = 'not_started'
  let rebuildDetail: string | undefined
  if (training.length === 0 && models.length === 0) {
    rebuildState = 'not_started'
  } else if (trainFailed && !trainDone) {
    rebuildState = 'failed'
    rebuildDetail = '重建任务失败'
  } else if (trainActive) {
    rebuildState = 'in_progress'
  } else if (trainDone) {
    rebuildState = 'done'
    rebuildDetail = models.length ? `${models.length} 个三维成果` : '重建已完成'
  } else {
    rebuildState = 'neutral'
    rebuildDetail = '状态未判定'
  }

  const drawDocs = reports.filter((r) => Boolean(r.drawingDocumentId || r.mainImageAssetId))
  const drawDraft = reports.some((r) => r.status === 'draft' || r.status === 'incomplete')

  let drawingState: CaseStepState = 'not_started'
  let drawingDetail: string | undefined
  if (reports.length === 0) {
    drawingState = 'not_started'
  } else if (drawDocs.length > 0) {
    drawingState = 'done'
    drawingDetail = '已有绘图或主图'
  } else if (drawDraft) {
    drawingState = 'needs_work'
    drawingDetail = '报告待完善，尚无绘图成果'
  } else {
    drawingState = 'not_started'
  }

  const reportDone = reports.some((r) => r.status === 'generated')
  const reportFailed = reports.some((r) => r.status === 'failed')
  const reportGenerating = reports.some((r) => r.status === 'generating')
  const reportNeeds = reports.some((r) => r.status === 'draft' || r.status === 'incomplete')

  let reportState: CaseStepState = 'not_started'
  let reportDetail: string | undefined
  if (reports.length === 0) {
    reportState = 'not_started'
  } else if (reportFailed && !reportDone) {
    reportState = 'failed'
  } else if (reportGenerating) {
    reportState = 'in_progress'
  } else if (reportDone) {
    reportState = 'done'
    reportDetail = `${reports.filter((r) => r.status === 'generated').length} 份已生成`
  } else if (reportNeeds) {
    reportState = 'needs_work'
  } else {
    reportState = 'neutral'
  }

  return [
    { key: 'assets', label: '现场资料', state: assetsState, detail: assetsDetail },
    { key: 'rebuild', label: '现场重建', state: rebuildState, detail: rebuildDetail },
    { key: 'drawing', label: '测量绘图', state: drawingState, detail: drawingDetail },
    { key: 'report', label: '报告编制', state: reportState, detail: reportDetail },
  ]
}
