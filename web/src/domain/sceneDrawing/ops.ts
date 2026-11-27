import type { SceneCalibration, SceneDrawingDocument, SceneDrawingObject, SceneImageEdit, SceneLayer } from './types'
import type { SceneDiagramKind } from '@/domain/sceneTypeCLayout'

export type SceneDrawingOp =
  | { type: 'addObject'; object: SceneDrawingObject }
  | { type: 'updateObject'; id: string; patch: Partial<SceneDrawingObject> }
  | { type: 'removeObjects'; ids: string[] }
  | { type: 'replaceObjects'; objects: SceneDrawingObject[] }
  | { type: 'setLayers'; layers: SceneLayer[] }
  | { type: 'setCalibration'; calibration: SceneCalibration }
  | { type: 'setImageEdit'; imageEdit: SceneImageEdit }
  | { type: 'setBasemap'; originalImageAssetId?: string; workingImageAssetId?: string; width: number; height: number }
  | { type: 'setSceneDiagramKind'; sceneDiagramKind: SceneDiagramKind }
  | { type: 'setCaptureHeight'; captureHeightMm?: number; heightSource: SceneDrawingDocument['heightSource'] }
  | { type: 'setName'; name: string }

export function applySceneOp(doc: SceneDrawingDocument, op: SceneDrawingOp): SceneDrawingDocument {
  const updatedAt = new Date().toISOString()
  switch (op.type) {
    case 'addObject':
      return { ...doc, objects: [...doc.objects, op.object], updatedAt }
    case 'updateObject':
      return {
        ...doc,
        objects: doc.objects.map((o) =>
          o.id === op.id ? ({ ...o, ...op.patch, id: o.id, type: o.type } as SceneDrawingObject) : o,
        ),
        updatedAt,
      }
    case 'removeObjects': {
      const set = new Set(op.ids)
      return { ...doc, objects: doc.objects.filter((o) => !set.has(o.id)), updatedAt }
    }
    case 'replaceObjects':
      return { ...doc, objects: op.objects, updatedAt }
    case 'setLayers':
      return { ...doc, layers: op.layers, updatedAt }
    case 'setCalibration':
      return { ...doc, calibration: op.calibration, updatedAt }
    case 'setImageEdit':
      return { ...doc, imageEdit: op.imageEdit, updatedAt }
    case 'setBasemap':
      return {
        ...doc,
        originalImageAssetId: op.originalImageAssetId,
        workingImageAssetId: op.workingImageAssetId,
        width: op.width,
        height: op.height,
        updatedAt,
      }
    case 'setSceneDiagramKind':
      return {
        ...doc,
        sceneDiagramKind: op.sceneDiagramKind,
        name: op.sceneDiagramKind === 'overhead' ? '现场实景俯瞰记录图' : '现场实景记录图',
        updatedAt,
      }
    case 'setCaptureHeight':
      return { ...doc, captureHeightMm: op.captureHeightMm, heightSource: op.heightSource, updatedAt }
    case 'setName':
      return { ...doc, name: op.name, updatedAt }
    default:
      return doc
  }
}

export function invertSceneOp(docBefore: SceneDrawingDocument, op: SceneDrawingOp): SceneDrawingOp {
  switch (op.type) {
    case 'addObject':
      return { type: 'removeObjects', ids: [op.object.id] }
    case 'updateObject': {
      const prev = docBefore.objects.find((o) => o.id === op.id)
      return prev
        ? { type: 'updateObject', id: op.id, patch: prev }
        : { type: 'replaceObjects', objects: docBefore.objects }
    }
    case 'removeObjects': {
      const removed = docBefore.objects.filter((o) => op.ids.includes(o.id))
      return { type: 'replaceObjects', objects: [...docBefore.objects.filter((o) => !op.ids.includes(o.id)), ...removed] }
    }
    case 'replaceObjects':
      return { type: 'replaceObjects', objects: docBefore.objects }
    case 'setLayers':
      return { type: 'setLayers', layers: docBefore.layers }
    case 'setCalibration':
      return { type: 'setCalibration', calibration: docBefore.calibration }
    case 'setImageEdit':
      return { type: 'setImageEdit', imageEdit: docBefore.imageEdit }
    case 'setBasemap':
      return {
        type: 'setBasemap',
        originalImageAssetId: docBefore.originalImageAssetId,
        workingImageAssetId: docBefore.workingImageAssetId,
        width: docBefore.width,
        height: docBefore.height,
      }
    case 'setSceneDiagramKind':
      return { type: 'setSceneDiagramKind', sceneDiagramKind: docBefore.sceneDiagramKind }
    case 'setCaptureHeight':
      return {
        type: 'setCaptureHeight',
        captureHeightMm: docBefore.captureHeightMm,
        heightSource: docBefore.heightSource,
      }
    case 'setName':
      return { type: 'setName', name: docBefore.name }
    default:
      return { type: 'replaceObjects', objects: docBefore.objects }
  }
}

export function newSceneObjectId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}
