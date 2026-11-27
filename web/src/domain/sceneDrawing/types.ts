import type { SceneDiagramKind } from '@/domain/sceneTypeCLayout'

export type SceneUnit = 'm' | 'cm' | 'mm'
export type SceneEndpointStyle = 'arrow' | 'dot' | 'slash'
export type SceneValueSource = 'calibrated' | 'schematic' | 'imported'
export type SceneHeightSource = 'user' | 'exif' | 'device' | 'unset'

export interface SceneVec2 {
  x: number
  y: number
}

export interface SceneRect {
  x: number
  y: number
  width: number
  height: number
}

export interface SceneLayer {
  id: string
  name: string
  visible: boolean
  locked: boolean
  order: number
}

export interface SceneObjectStyle {
  stroke: string
  strokeWidthMm: number
  fill: string
  opacity: number
  fontSizeMm?: number
  endpointStyle?: SceneEndpointStyle
}

interface SceneObjectBase {
  id: string
  type: string
  layerId: string
  locked?: boolean
  style: SceneObjectStyle
}

export interface SceneDimensionObject extends SceneObjectBase {
  type: 'dimension'
  /** 图像像素坐标 */
  a: SceneVec2
  b: SceneVec2
  labelOverride?: string
  valueSource: SceneValueSource
  unit: SceneUnit
  endpointStyle: SceneEndpointStyle
}

export interface SceneContinuousDimensionObject extends SceneObjectBase {
  type: 'continuousDimension'
  points: SceneVec2[]
  valueSource: SceneValueSource
  unit: SceneUnit
  endpointStyle: SceneEndpointStyle
}

export interface SceneTextObject extends SceneObjectBase {
  type: 'text'
  position: SceneVec2
  text: string
  rotation: number
}

export interface SceneCalloutObject extends SceneObjectBase {
  type: 'callout'
  anchor: SceneVec2
  textPos: SceneVec2
  text: string
}

export interface SceneArrowObject extends SceneObjectBase {
  type: 'arrow'
  a: SceneVec2
  b: SceneVec2
}

export interface SceneMagnifierObject extends SceneObjectBase {
  type: 'magnifier'
  /** 原图源区域（像素） */
  source: SceneRect
  /** 放大视图在画布上的放置 */
  view: SceneRect
  magnification: number
}

export interface SceneOverviewBoxObject extends SceneObjectBase {
  type: 'overviewBox'
  rect: SceneRect
  linkedObjectIds: string[]
  title: string
}

export type SceneDrawingObject =
  | SceneDimensionObject
  | SceneContinuousDimensionObject
  | SceneTextObject
  | SceneCalloutObject
  | SceneArrowObject
  | SceneMagnifierObject
  | SceneOverviewBoxObject

export interface SceneImageEdit {
  /** 相对原图像素的裁剪；undefined 表示整图 */
  crop?: SceneRect
  rotationDeg: number
  /** 预览缩放（不改变测量语义，仅显示） */
  displayScale: number
  brightness: number
  contrast: number
  saturation: number
}

export interface SceneCalibration {
  status: 'uncalibrated' | 'calibrated' | 'needs_recalibration'
  pointA?: SceneVec2
  pointB?: SceneVec2
  knownLength?: number
  unit: SceneUnit
  /** 校准时绑定的 working 图像版本 */
  boundWorkingImageId?: string
}

export interface SceneExternalMeasureImport {
  id: string
  importedAt: string
  note: string
  confirmed: boolean
}

export interface SceneDrawingDocument {
  id: string
  reportId: string
  version: 1
  documentKind: 'scene'
  sceneDiagramKind: SceneDiagramKind
  name: string
  /** 画布逻辑尺寸 = working 图像像素尺寸 */
  width: number
  height: number
  originalImageAssetId?: string
  workingImageAssetId?: string
  imageEdit: SceneImageEdit
  calibration: SceneCalibration
  layers: SceneLayer[]
  objects: SceneDrawingObject[]
  captureHeightMm?: number
  heightSource: SceneHeightSource
  externalImports: SceneExternalMeasureImport[]
  createdAt: string
  updatedAt: string
}

export const DEFAULT_SCENE_STYLE: SceneObjectStyle = {
  stroke: '#00e5ff',
  strokeWidthMm: 0.35,
  fill: 'none',
  opacity: 1,
  fontSizeMm: 3.2,
  endpointStyle: 'arrow',
}

export function createEmptySceneDrawing(
  reportId: string,
  id: string,
  kind: SceneDiagramKind = 'real_scene',
): SceneDrawingDocument {
  const now = new Date().toISOString()
  return {
    id,
    reportId,
    version: 1,
    documentKind: 'scene',
    sceneDiagramKind: kind,
    name: kind === 'overhead' ? '现场实景俯瞰记录图' : '现场实景记录图',
    width: 1200,
    height: 800,
    imageEdit: {
      rotationDeg: 0,
      displayScale: 1,
      brightness: 0,
      contrast: 0,
      saturation: 0,
    },
    calibration: { status: 'uncalibrated', unit: 'm' },
    layers: [
      { id: 'layer-anno', name: '标注', visible: true, locked: false, order: 0 },
      { id: 'layer-measure', name: '尺寸', visible: true, locked: false, order: 1 },
      { id: 'layer-magnifier', name: '局部放大', visible: true, locked: false, order: 2 },
    ],
    objects: [],
    heightSource: 'unset',
    externalImports: [],
    createdAt: now,
    updatedAt: now,
  }
}
