import type { ReportKind } from '@/services/types'

export const REPORT_KIND_ORDER: ReportKind[] = ['record', 'scene']

/** 每个事故（项目）至少需要具备其中一种报告 */
export const MIN_REPORT_KINDS_REQUIRED = 1

export const REPORT_KIND_META: Record<
  ReportKind,
  {
    title: string
    purpose: string
    documentTitle: string
    needsModel: boolean
    allowImportImageOnly: boolean
  }
> = {
  record: {
    title: '现场记录图',
    purpose: '道路几何、尺寸链、车辆与痕迹位置等现场记录（B 型现场图）',
    documentTitle: '道路交通事故现场图',
    needsModel: false,
    allowImportImageOnly: true,
  },
  scene: {
    title: '现场实景记录图',
    purpose: '实景影像、痕迹位置、车辆姿态与行驶方向',
    documentTitle: '道路交通事故现场实景记录图',
    needsModel: false,
    allowImportImageOnly: true,
  },
}

const COMMON_KEYS = [
  'place',
  'arrive',
  'date',
  'weather',
  'road',
  'north',
  'notes',
  'surveyor',
  'draftsperson',
  'party',
  'witness',
] as const

const RECORD_KEYS = ['scale', 'baseline', 'scaleVerified', 'plan_unit'] as const

export const FIELDS_SCHEMA: Record<ReportKind, readonly string[]> = {
  record: [...COMMON_KEYS, ...RECORD_KEYS],
  scene: COMMON_KEYS,
}

export const FIELD_LABELS: Record<string, string> = {
  place: '事故发生地点',
  arrive: '到达时间',
  date: '记录/绘图日期',
  weather: '天气',
  road: '路面性质',
  north: '北向校核说明',
  notes: '说明',
  surveyor: '勘查员',
  draftsperson: '绘图员',
  party: '当事人',
  witness: '见证人',
  scale: '比例尺说明',
  baseline: '参照基准',
  scaleVerified: '比例已验证',
  plan_unit: '图面单位',
}

export function emptyFieldsForKind(kind: ReportKind): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const key of FIELDS_SCHEMA[kind]) {
    fields[key] = key === 'north' ? '上北下南' : key === 'scaleVerified' ? 'false' : ''
  }
  return fields
}

export function requiredFieldKeys(kind: ReportKind): string[] {
  const base = ['place', 'date', 'surveyor', 'north']
  if (kind === 'record') return [...base, 'scale']
  return base
}

export function isScaleUnverified(fields: Record<string, string>) {
  return fields.scaleVerified !== 'true' && fields.scaleVerified !== '是'
}

/** 将历史 kind（overhead/scan/plan）映射到现行两种类型 */
export function normalizeReportKind(raw: string | undefined | null): ReportKind {
  if (raw === 'record' || raw === 'scene') return raw
  if (raw === 'plan') return 'record'
  if (raw === 'overhead' || raw === 'scan') return 'scene'
  return 'record'
}
