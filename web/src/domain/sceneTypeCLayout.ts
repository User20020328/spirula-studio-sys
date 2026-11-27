/**
 * 道路交通事故现场实景记录图 · C/D 型（A4 横装）版式参数。
 *
 * 标准依据：用户提供的 GA/T 49-2019 截图 5.1–5.3 + 图 F.1 示例。
 * 仓库内无完整 GA/T 49 / GA/T 41 PDF，不得补造条款号或误差限。
 *
 * - VERIFIED_FROM_USER_EXCERPT：截图条文可直接采用
 * - ESTIMATED：按图 F.1 截图比例估算（无条文 mm）
 * - CHOSEN：规范区间内的选用值
 */

export const TYPE_C_SOURCE = {
  paper:
    'GA/T 49-2019 用户截图 5.1.1/5.2：A4；C 型现场实景记录图横装；D 型现场实景俯瞰记录图横装；上边 25±1mm；装订边 20±1mm；图文区 257×170mm',
  frame:
    '5.3：图框线宽可选 1.0～1.5mm；坐标格 2～5mm；计算机绘图除外可不印隐格',
  fieldsFromF1:
    '图 F.1：到达事故现场时间、天气、路面性质、事故发生地点；说明；绘图时间；勘查员/绘图员/当事人/见证人',
  missing: '完整 GA/T 49 正文、GA/T 41 误差条款原文未入库；尺寸线端点条款号待确认',
} as const

/** C = 普通实景；D = 俯瞰实景（同纸型，标题与高度字段不同） */
export type SceneDiagramKind = 'real_scene' | 'overhead'

export const SCENE_DIAGRAM_TITLES: Record<SceneDiagramKind, string> = {
  real_scene: '道路交通事故现场实景记录图',
  overhead: '道路交通事故现场实景俯瞰记录图',
}

/** VERIFIED_FROM_USER_EXCERPT — 纸张（与 B 型纸张常量数值一致，来源独立核对） */
export const TYPE_C_PAGE = {
  widthMm: 297,
  heightMm: 210,
  /** 上边 25±1 → 取 25 */
  marginTopMm: 25,
  /**
   * 装订边 20±1（横装装订边在上边方向的钉口侧）。
   * 实现：纸面左边距取 20mm（与既有 B 型钉口/左白边一致），使图文区宽 257 = 297−20−20。
   */
  marginLeftMm: 20,
  marginRightMm: 20,
  /** 地脚：210 − 25 − 170 = 15 */
  marginBottomMm: 15,
} as const

/** VERIFIED_FROM_USER_EXCERPT */
export const TYPE_C_GRAPHIC_AREA = {
  widthMm: 257,
  heightMm: 170,
} as const

/**
 * ESTIMATED — 图文区内竖向分区（按图 F.1 比例，合计 170mm）
 * title 13 + frame 148.9 + signature 8.1 ≈ 170
 */
export const TYPE_C_BANDS = {
  titleHeightMm: 13.0,
  frameHeightMm: 148.9,
  signatureHeightMm: 8.1,
} as const

/** ESTIMATED / CHOSEN — 图框内分区 */
export const TYPE_C_FRAME = {
  /** CHOSEN — 1.0～1.5mm 取 1.0 */
  borderMm: 1.0,
  tableRow1Mm: 6.7,
  tableRow2Mm: 5.8,
  notesBlockMm: 18.4,
  noteLineMm: 4.6,
  get imageHeightMm() {
    return TYPE_C_BANDS.frameHeightMm - this.tableRow1Mm - this.tableRow2Mm - this.notesBlockMm
  },
} as const

/** ESTIMATED — 顶表列宽（合计 257mm，对齐 F.1 / B 型测得比例） */
export const TYPE_C_TABLE_COLS = {
  arriveLabelMm: 39.8,
  arriveValueMm: 102.1,
  weatherLabelMm: 23.7,
  weatherValueMm: 26.0,
  roadLabelMm: 21.5,
  roadValueMm: 44.0,
} as const

export const TYPE_C_PLACE_LABEL_MM = TYPE_C_TABLE_COLS.arriveLabelMm

/** CHOSEN — 编辑器可选参考格；打印默认不画（计算机绘图除外） */
export const TYPE_C_GRID_STEP_MM = 5

export const TYPE_C_TYPE = {
  titlePt: 16,
  titleLetterSpacingMm: 2.4,
  bodyPt: 10.5,
  smallPt: 9,
  signaturePt: 10.5,
} as const

export const TYPE_C_EXPORT_DPI = 150
export const TYPE_C_JPEG_QUALITY = 0.92

export function typeCMmToPx(mm: number, dpi = TYPE_C_EXPORT_DPI) {
  return (mm / 25.4) * dpi
}

export const TYPE_C_PAGE_PX = {
  width: Math.round(typeCMmToPx(TYPE_C_PAGE.widthMm)),
  height: Math.round(typeCMmToPx(TYPE_C_PAGE.heightMm)),
} as const

export const REPORT_SONG_STACK =
  '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", "宋体", serif'

export type CapabilityStatus =
  | 'standard_required'
  | 'standard_optional'
  | 'product_enhancement'
  | 'unimplemented_external'
  | 'unimplemented_missing_standard'

/** 能力矩阵：已实现 / 未实现 / 依赖外部 — 不得宣称认证或符合未核对条款 */
export const CAPABILITY_MATRIX: {
  id: string
  label: string
  status: CapabilityStatus
  implemented: boolean
  note: string
}[] = [
  {
    id: 'type_c_paper',
    label: 'C/D 型 A4 横装 257×170 图文区',
    status: 'standard_required',
    implemented: true,
    note: '依据用户提供的 GA/T 49-2019 截图 5.1–5.2',
  },
  {
    id: 'type_c_header_fields',
    label: '表头/说明/签名区（F.1）',
    status: 'standard_required',
    implemented: true,
    note: '字段按 F.1；行高列宽 ESTIMATED',
  },
  {
    id: 'scene_editor',
    label: '实景底图标注工作区（与符号绘图分流）',
    status: 'product_enhancement',
    implemented: true,
    note: 'GA/T 49 要求实景记录图，编辑器为产品实现',
  },
  {
    id: 'image_edit',
    label: '裁剪/旋转/亮度/对比度/饱和度（保留原图）',
    status: 'product_enhancement',
    implemented: true,
    note: '非标准强制；变换后校准需复核',
  },
  {
    id: 'dimension_endpoints',
    label: '尺寸线端点 arrow/dot/slash',
    status: 'standard_optional',
    implemented: true,
    note: '样式控件已实现；具体条款号待对照 GA/T 49 正文',
  },
  {
    id: 'calibration',
    label: '图像两点校准与单位',
    status: 'product_enhancement',
    implemented: true,
    note: '未校准不输出伪造物理长度',
  },
  {
    id: 'gat41_error',
    label: 'GA/T 41 测量误差符合性',
    status: 'unimplemented_missing_standard',
    implemented: false,
    note: '缺原文；仅声明需现场设备/规定复核',
  },
  {
    id: 'stitch',
    label: '≥10 张拼接与 n×30s',
    status: 'unimplemented_external',
    implemented: false,
    note: '无验证算法/服务；不做假成功',
  },
  {
    id: 'auto_lane',
    label: '车道线/坡度/弯道自动识别',
    status: 'unimplemented_external',
    implemented: false,
    note: '增强能力未实现',
  },
  {
    id: 'video_frame',
    label: '视频单帧提取',
    status: 'unimplemented_external',
    implemented: false,
    note: '请外部导出后本地导入',
  },
  {
    id: 'lidar_basemap',
    label: '激光扫描图底图',
    status: 'unimplemented_external',
    implemented: false,
    note: '无报告级扫描图格式接入',
  },
  {
    id: 'jpeg_export',
    label: 'JPEG/PNG/打印 同版式导出',
    status: 'product_enhancement',
    implemented: true,
    note: '可配置 DPI/质量；不宣称未验证标准符合性',
  },
  {
    id: 'overhead_height',
    label: '俯瞰拍摄高度（用户录入）',
    status: 'product_enhancement',
    implemented: true,
    note: '禁止无来源推断；缺省显示未填写',
  },
]

export const MEASUREMENT_DISCLAIMER =
  '软件测量结果，需依据现场测量设备/规定复核。本系统未宣称符合 GA/T 41，亦未获得标准/计量认证。'
