import type { ProjectStatus } from '@/services/types'

/** 用户可见业务文案（内部仍用 Project / projectId） */
export const CASE_COPY = {
  systemTitle: '交通事故现场绘图系统',
  navOverview: '警情工作台',
  navCases: '案件管理',
  navAssets: '现场资料',
  navRebuild: '现场重建',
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
  demoSuffix: '（演示）',

  assetsModule: '现场资料',
  rebuildModule: '现场重建',
  scene3dModule: '三维现场',
  reportsModule: '现场图与报告',

  startRebuild: '开始现场重建',
  rebuildDetail: '现场重建详情',
  viewScene3d: '查看三维现场',
  drawScene: '绘制现场图',
  editReport: '编制现场报告',
  uploadAssets: '上传现场资料',
  computeStatus: '计算服务状态',
  caseTasks: '本案处理任务',
  caseReportStatus: '本案报告状态',
  caseProgress: '本案现场处理进度',
  caseSceneView: '本案现场视图',

  statusActive: '处理中',
  statusArchived: '已归档',
} as const

export function caseStatusLabel(status: ProjectStatus): string {
  return status === 'archived' ? CASE_COPY.statusArchived : CASE_COPY.statusActive
}

export function displayOrUnfilled(value: string | null | undefined): string {
  const t = value?.trim()
  return t ? t : CASE_COPY.notFilled
}
