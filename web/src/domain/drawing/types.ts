/** 现场绘图文档 — 与页面组件解耦的可序列化模型 */

import {
  GBT_SYMBOL_LIBRARY_ID,
  GBT_SYMBOL_LIBRARY_VERSION,
} from './gbtSymbolCatalog'
import { DEFAULT_PAPER_LINE_WIDTH_B_MM, type LineStyleCode } from './lineStyles'

export type { LineStyleCode }

export type DrawingUnit = 'm' | 'cm' | 'mm'

export interface Vec2 {
  x: number
  y: number
}

export interface DrawingTransform {
  x: number
  y: number
  rotation: number
  scaleX: number
  scaleY: number
}

export interface DrawingStyle {
  stroke: string
  strokeWidth: number
  strokeDasharray?: string
  fill: string
  opacity: number
  fontSize?: number
  fontFamily?: string
  /** 表 D.1 标准图线代号；缺省则按自定义 strokeWidth/dash 绘制 */
  lineStyleCode?: LineStyleCode
}

export type DrawingTool =
  | 'select'
  | 'pan'
  | 'linework'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'text'
  | 'dimension'
  | 'symbol'
  | 'basemap'

/** 图线统一入口下的绘制方式 */
export type LineDrawMode = 'line' | 'polyline'

export type DrawingObjectType =
  | 'line'
  | 'polyline'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'text'
  | 'symbol'
  | 'dimension'

export interface DrawingLayer {
  id: string
  name: string
  visible: boolean
  locked: boolean
  order: number
}

interface DrawingObjectBase {
  id: string
  type: DrawingObjectType
  layerId: string
  name?: string
  transform: DrawingTransform
  style: DrawingStyle
  locked?: boolean
}

export interface LineObject extends DrawingObjectBase {
  type: 'line'
  x2: number
  y2: number
}

export interface PolylineObject extends DrawingObjectBase {
  type: 'polyline'
  points: Vec2[]
  closed?: boolean
}

export interface RectObject extends DrawingObjectBase {
  type: 'rect'
  width: number
  height: number
}

export interface EllipseObject extends DrawingObjectBase {
  type: 'ellipse'
  rx: number
  ry: number
}

export interface ArrowObject extends DrawingObjectBase {
  type: 'arrow'
  x2: number
  y2: number
}

export interface TextObject extends DrawingObjectBase {
  type: 'text'
  text: string
}

export interface SymbolObject extends DrawingObjectBase {
  type: 'symbol'
  symbolId: string
  width: number
  height: number
  /** 无法映射到 GB/T 库的旧符号，仍可读，提示替换 */
  legacySymbol?: boolean
}

export interface DimensionObject extends DrawingObjectBase {
  type: 'dimension'
  x2: number
  y2: number
  /** 展示用标签；校准时由真实长度覆盖计算 */
  labelOverride?: string
}

export type DrawingObject =
  | LineObject
  | PolylineObject
  | RectObject
  | EllipseObject
  | ArrowObject
  | TextObject
  | SymbolObject
  | DimensionObject

export interface DrawingBackground {
  kind: 'blank' | 'grid' | 'image'
  imageAssetId?: string
  opacity: number
  locked: boolean
  /** 底图在画布上的放置（不改变校准矩阵语义：校准相对画布坐标） */
  offsetX: number
  offsetY: number
  scale: number
}

export interface DrawingCalibration {
  status: 'uncalibrated' | 'calibrated'
  pointA?: Vec2
  pointB?: Vec2
  /** 已知真实长度 */
  knownLength?: number
  unit: DrawingUnit
}

export interface DrawingDocument {
  id: string
  reportId: string
  /** 1 = 旧文档；2 = GB/T 11797 符号库 + 标准图线字段 */
  version: 1 | 2
  name: string
  width: number
  height: number
  background: DrawingBackground
  calibration: DrawingCalibration
  layers: DrawingLayer[]
  objects: DrawingObject[]
  createdAt: string
  updatedAt: string
  symbolLibraryId?: string
  symbolLibraryVersion?: string
  /** 纸面线宽基准 b（mm），默认 0.5 */
  paperLineWidthBMm?: number
}

export const DEFAULT_STYLE: DrawingStyle = {
  stroke: '#111111',
  strokeWidth: 2,
  fill: 'none',
  opacity: 1,
  fontSize: 14,
  fontFamily: 'Noto Serif SC, SimSun, serif',
  lineStyleCode: 'A',
}

export function createEmptyDrawing(reportId: string, id: string): DrawingDocument {
  const now = new Date().toISOString()
  return {
    id,
    reportId,
    version: 2,
    name: '现场绘图',
    width: 1200,
    height: 800,
    background: {
      kind: 'grid',
      opacity: 1,
      locked: true,
      offsetX: 0,
      offsetY: 0,
      scale: 1,
    },
    calibration: { status: 'uncalibrated', unit: 'm' },
    layers: [
      { id: 'layer-traffic', name: '交通元素类', visible: true, locked: false, order: 0 },
      { id: 'layer-road', name: '道路类', visible: true, locked: false, order: 1 },
      { id: 'layer-safety', name: '安全设施类', visible: true, locked: false, order: 2 },
      { id: 'layer-land', name: '土地类', visible: true, locked: false, order: 3 },
      { id: 'layer-trace', name: '动态痕迹类', visible: true, locked: false, order: 4 },
      { id: 'layer-anno', name: '标注', visible: true, locked: false, order: 5 },
    ],
    objects: [],
    createdAt: now,
    updatedAt: now,
    symbolLibraryId: GBT_SYMBOL_LIBRARY_ID,
    symbolLibraryVersion: GBT_SYMBOL_LIBRARY_VERSION,
    paperLineWidthBMm: DEFAULT_PAPER_LINE_WIDTH_B_MM,
  }
}
