/**
 * 道路交通事故现场图 · B 型（A4 横装）版式参数。
 *
 * 图文区定义（依据附件尺寸要求 / 行业制图规范表述）：
 * - 图文区 = 标题 + 图框（顶栏表 + 坐标网格绘图区 + 说明/绘图时间）+ 图框外签名行
 * - 图文区尺寸 257×170mm ≠ 中间网格绘图区
 *
 * 来源标注：
 * - VERIFIED：附件尺寸条文可直接采用
 * - ESTIMATED：由参考截图（599×387）按图文区 257×170 校准测得，非原始矢量/PDF 量测
 * - CHOSEN：规范给出区间时的选用值
 */

export const TYPE_B_SOURCE = {
  verifiedPaper: '附件尺寸要求：A4；B 型横装；天头 25±1mm；钉口 20±1mm；图文区 257×170mm；图框线 1.0～1.5mm；坐标格 2mm 或 5mm',
  estimatedFromScreenshot:
    '附件第一张参考截图 599×387px，按图文区宽高映射；无独立 B 型空白 PDF/高清矢量可供核验字号与字距',
  notUsedAsTemplate: '符号标准库 SVG / 03_现场平面示意图.pdf 仅作图元资产，不作为 B 型报告版式来源',
} as const

/** VERIFIED — 纸张 */
export const PAGE = {
  widthMm: 297,
  heightMm: 210,
  /** 天头 */
  marginTopMm: 25,
  /** 钉口 / 左白边 */
  marginLeftMm: 20,
  /** 右白边：297 − 20 − 257 = 20 */
  marginRightMm: 20,
  /** 地脚：210 − 25 − 170 = 15 */
  marginBottomMm: 15,
} as const

/** VERIFIED — 图文区（含标题、图框、签名，不是纯网格） */
export const GRAPHIC_AREA = {
  widthMm: 257,
  heightMm: 170,
} as const

/**
 * ESTIMATED — 图文区内竖向分区（截图校准，合计 170mm）
 * title 13.0 + frame 148.9 + signature 8.1 ≈ 170
 */
export const BANDS = {
  titleHeightMm: 13.0,
  frameHeightMm: 148.9,
  signatureHeightMm: 8.1,
} as const

/** ESTIMATED — 图框内分区 */
export const FRAME = {
  /** CHOSEN — 规范 1.0～1.5mm */
  borderMm: 1.0,
  tableRow1Mm: 6.7,
  tableRow2Mm: 5.8,
  /** 说明三行 + 绘图时间行，截图测约 18.4mm */
  notesBlockMm: 18.4,
  noteLineMm: 4.6,
  /** 网格高度 = frame − table − notes − 边线占用的视觉重叠按内容盒计算 */
  get gridHeightMm() {
    return this.innerHeightMm - this.tableRow1Mm - this.tableRow2Mm - this.notesBlockMm
  },
  get innerHeightMm() {
    return BANDS.frameHeightMm
  },
  get innerWidthMm() {
    return GRAPHIC_AREA.widthMm
  },
} as const

/** ESTIMATED — 顶栏第一列表格列宽（合计 257mm） */
export const TABLE_COLS = {
  arriveLabelMm: 39.8,
  arriveValueMm: 102.1,
  weatherLabelMm: 23.7,
  weatherValueMm: 26.0,
  roadLabelMm: 21.5,
  roadValueMm: 44.0,
} as const

/** 第二行地点标签与第一行列宽对齐（截图：同 99px 分界） */
export const PLACE_LABEL_MM = TABLE_COLS.arriveLabelMm

/** CHOSEN — 坐标格；截图估测约 4.0mm（可能受抗锯齿影响），规范可选 2/5，采用 5 */
export const GRID_STEP_MM = 5

/** ESTIMATED — 字号（pt）；截图无法核实原表精确字号 */
export const TYPE = {
  titlePt: 16,
  /** 标题字距：按「九字撑满约 172mm」估算 */
  titleLetterSpacingMm: 4.2,
  bodyPt: 10.5,
  smallPt: 9,
  signaturePt: 10.5,
} as const

/** ESTIMATED — 方向标位置（网格区内右上） */
export const DIRECTION = {
  offsetRightMm: 18,
  offsetTopMm: 8,
  arrowHeightMm: 14,
  arrowWidthMm: 8,
} as const

/** PNG 导出 */
export const EXPORT_DPI = 150

export function mmToPx(mm: number, dpi = EXPORT_DPI) {
  return (mm / 25.4) * dpi
}

export const PAGE_PX = {
  width: Math.round(mmToPx(PAGE.widthMm)),
  height: Math.round(mmToPx(PAGE.heightMm)),
} as const

/** 可随应用分发的中文宋体栈（未核实原表具体字库名） */
export const REPORT_SONG_STACK =
  '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", "宋体", serif'
