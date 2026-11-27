/**
 * GB/T 11797 / 图线表 D.1 代号（与产品核对清单一致）。
 * 默认线宽基准 b = 0.5 mm；细线 ≈ 0.3b（依据 APP STANDARD_CHECKLIST；
 * 若原文表 D.1 另有可选值，以原文为准——当前按核对清单默认实现，非 APP 版式估算 0.7/0.25）。
 * F/G 的 dash 节距为产品实现参数，非强制标准数值。
 */

export type LineStyleCode = 'A' | 'B' | 'C' | 'D' | 'F' | 'G'

export const DEFAULT_PAPER_LINE_WIDTH_B_MM = 0.5
/** 文档坐标 ≈ CSS px @ 100%；导出时再乘 dpiScale */
export const DOCUMENT_DPI = 96

export interface LineStyleDef {
  code: LineStyleCode
  nameZh: string
  /** 相对基准 b 的线宽倍数 */
  widthFactor: number
  usage: string
  geometry: 'solid' | 'wave' | 'zigzag' | 'dash' | 'dashDot'
}

export const LINE_STYLE_DEFS: LineStyleDef[] = [
  {
    code: 'A',
    nameZh: '粗实线',
    widthFactor: 1,
    usage: '可见轮廓、图框等',
    geometry: 'solid',
  },
  {
    code: 'B',
    nameZh: '细实线',
    widthFactor: 0.3,
    usage: '尺寸线、指引线、剖面线等',
    geometry: 'solid',
  },
  {
    code: 'C',
    nameZh: '波浪线',
    widthFactor: 0.3,
    usage: '断裂边界（真实波浪几何，非虚线冒充）',
    geometry: 'wave',
  },
  {
    code: 'D',
    nameZh: '双折线',
    widthFactor: 0.3,
    usage: '断裂边界（真实双折几何，非虚线冒充）',
    geometry: 'zigzag',
  },
  {
    code: 'F',
    nameZh: '虚线',
    widthFactor: 0.3,
    usage: '不可见轮廓等',
    geometry: 'dash',
  },
  {
    code: 'G',
    nameZh: '点画线',
    widthFactor: 0.3,
    usage: '对称中心线、轨迹线等',
    geometry: 'dashDot',
  },
]

/** 实现参数：虚线/点画线节距（文档 px），非标准强制值 */
export const LINE_DASH_IMPL = {
  /** F：划—空 */
  F: { dash: 8, gap: 4 },
  /** G：长划—空—点—空 */
  G: { long: 12, gap: 3, dot: 1.5 },
} as const

export function getLineStyleDef(code: LineStyleCode | undefined): LineStyleDef | undefined {
  if (!code) return undefined
  return LINE_STYLE_DEFS.find((d) => d.code === code)
}

export function paperMmToDocPx(mm: number, dpi = DOCUMENT_DPI): number {
  return (mm * dpi) / 25.4
}

export function lineWidthDocPx(
  code: LineStyleCode | undefined,
  paperLineWidthBMm = DEFAULT_PAPER_LINE_WIDTH_B_MM,
  customStrokeWidth?: number,
): number {
  const def = getLineStyleDef(code)
  if (!def) return customStrokeWidth ?? paperMmToDocPx(paperLineWidthBMm)
  return paperMmToDocPx(paperLineWidthBMm * def.widthFactor)
}

export type LinePurposePreset = 'outline' | 'dimension' | 'hidden' | 'center' | 'break'

export function purposeToLineStyle(purpose: LinePurposePreset): LineStyleCode {
  switch (purpose) {
    case 'outline':
      return 'A'
    case 'dimension':
      return 'B'
    case 'hidden':
      return 'F'
    case 'center':
      return 'G'
    case 'break':
      return 'C'
    default:
      return 'A'
  }
}
