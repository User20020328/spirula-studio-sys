import type { HandlingStatus, ProjectStatus, WorkflowPath } from '@/services/types'
import { WORKFLOW_PATH_LABEL } from '@/domain/caseWorkflow'

/** 用户可见业务文案（内部仍用 Project / projectId） */
export const CASE_COPY = {
  systemTitle: '交通事故现场绘图系统',
  navQuickSurvey: '事故快勘',
  navOverview: '警情工作台',
  navCases: '案件管理',
  navAssets: '现场资料',
  navRebuild: '三维重建',
  navScene3d: '三维现场',
  navReports: '现场图与报告',

  caseWord: '案件',
  currentCase: '当前案件',
  caseName: '案件名称',
  caseCode: '案件编号',
  caseCodeHint: '本系统案件标识，非外部公安业务正式案号',
  caseDetail: '案件详情',
  caseWorkbench: '案件工作台',
  newCase: '新建案件',
  selectCase: '选择案件',
  viewCase: '查看案件',
  backToCase: '返回案件',
  continueQuickSurvey: '继续事故快勘',
  caseStatus: '案件办理状态',
  caseCount: '案件总数',
  activeCases: '处理中案件',
  allVisibleCases: '全部可见案件',

  accidentTime: '事故发生时间',
  accidentPlace: '事故地点',
  brief: '简要情况',
  assignee: '承办人员',
  handlingUnit: '办案单位',
  notes: '备注',
  notFilled: '未填写',
  notRecorded: '未记录',
  demoSuffix: '（演示）',

  assetsModule: '现场资料',
  rebuildModule: '三维重建',
  scene3dModule: '三维现场',
  reportsModule: '现场图与报告',

  startRebuild: '开始三维重建',
  rebuildDetail: '三维重建详情',
  viewScene3d: '查看三维模型',
  drawScene: '绘制现场图',
  editReport: '编制现场报告',
  uploadAssets: '上传现场资料',
  computeStatus: '计算服务状态',
  caseTasks: '本案处理任务',
  caseReportStatus: '本案报告状态',
  caseProgress: '本案现场处理进度',
  caseSceneView: '本案现场视图',

  workflowPath: '办理路径',
  tabInfo: '案件信息',
  tabAssets: '现场资料',
  tabOutcomes: '现场成果',
  tabSignatures: '签名记录',
  tabLog: '办理记录',

  signatureDisclaimer: '此处为流程签名留存，输入姓名不等于已完成电子签署。',
  closeDisclaimer: '办结仅保存本系统办理状态，不宣称已同步外部交警系统。',
  alarmNotConnected: '暂未接入警情来源（不宣称已连接交警内部系统）',
  noPendingAlarm: '暂无待确认警情',
  selectCaseHint: '原汇总页已取消，请先选择案件后再进入对应业务。',

  statusActive: '处理中',
  statusArchived: '已归档',
  statusHandling: '办理中',
  statusClosed: '已办结',
} as const

export function caseStatusLabel(status: ProjectStatus): string {
  return status === 'archived' ? CASE_COPY.statusArchived : CASE_COPY.statusActive
}

export function handlingStatusLabel(status: HandlingStatus | null | undefined): string {
  if (status === 'closed') return CASE_COPY.statusClosed
  if (status === 'in_progress') return CASE_COPY.statusHandling
  return CASE_COPY.notRecorded
}

export function workflowPathLabel(path: WorkflowPath | null | undefined): string {
  if (!path) return '未选择'
  return WORKFLOW_PATH_LABEL[path]
}

export function displayOrUnfilled(value: string | null | undefined): string {
  const t = value?.trim()
  return t ? t : CASE_COPY.notFilled
}
