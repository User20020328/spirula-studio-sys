/** 现场绘图文档 — 与页面组件解耦的可序列化模型 */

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
}

export type DrawingTool =
  | 'select'
  | 'pan'
  | 'line'
  | 'polyline'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'text'
  | 'dimension'
  | 'symbol'
  | 'basemap'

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
  version: 1
  name: string
  width: number
  height: number
  background: DrawingBackground
  calibration: DrawingCalibration
  layers: DrawingLayer[]
  objects: DrawingObject[]
  createdAt: string
  updatedAt: string
}

export const DEFAULT_STYLE: DrawingStyle = {
  stroke: '#111111',
  strokeWidth: 2,
  fill: 'none',
  opacity: 1,
  fontSize: 14,
  fontFamily: 'Noto Serif SC, SimSun, serif',
}

export function createEmptyDrawing(reportId: string, id: string): DrawingDocument {
  const now = new Date().toISOString()
  return {
    id,
    reportId,
    version: 1,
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
      { id: 'layer-road', name: '道路', visible: true, locked: false, order: 0 },
      { id: 'layer-symbol', name: '图符', visible: true, locked: false, order: 1 },
      { id: 'layer-trace', name: '痕迹', visible: true, locked: false, order: 2 },
      { id: 'layer-anno', name: '标注', visible: true, locked: false, order: 3 },
    ],
    objects: [],
    createdAt: now,
    updatedAt: now,
  }
}
