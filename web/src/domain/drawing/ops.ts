import type { DrawingDocument, DrawingObject, DrawingLayer, DrawingCalibration, DrawingBackground } from '@/domain/drawing/types'

export type DrawingOp =
  | { type: 'addObject'; object: DrawingObject }
  | { type: 'updateObject'; id: string; patch: Partial<DrawingObject> }
  | { type: 'removeObjects'; ids: string[] }
  | { type: 'replaceObjects'; objects: DrawingObject[] }
  | { type: 'setLayers'; layers: DrawingLayer[] }
  | { type: 'setCalibration'; calibration: DrawingCalibration }
  | { type: 'setBackground'; background: DrawingBackground }
  | { type: 'setName'; name: string }

export function applyDrawingOp(doc: DrawingDocument, op: DrawingOp): DrawingDocument {
  switch (op.type) {
    case 'addObject':
      return { ...doc, objects: [...doc.objects, op.object], updatedAt: new Date().toISOString() }
    case 'updateObject':
      return {
        ...doc,
        objects: doc.objects.map((o) => (o.id === op.id ? ({ ...o, ...op.patch, id: o.id, type: o.type } as DrawingObject) : o)),
        updatedAt: new Date().toISOString(),
      }
    case 'removeObjects': {
      const set = new Set(op.ids)
      return { ...doc, objects: doc.objects.filter((o) => !set.has(o.id)), updatedAt: new Date().toISOString() }
    }
    case 'replaceObjects':
      return { ...doc, objects: op.objects, updatedAt: new Date().toISOString() }
    case 'setLayers':
      return { ...doc, layers: op.layers, updatedAt: new Date().toISOString() }
    case 'setCalibration':
      return { ...doc, calibration: op.calibration, updatedAt: new Date().toISOString() }
    case 'setBackground':
      return { ...doc, background: op.background, updatedAt: new Date().toISOString() }
    case 'setName':
      return { ...doc, name: op.name, updatedAt: new Date().toISOString() }
    default:
      return doc
  }
}

export function invertDrawingOp(docBefore: DrawingDocument, op: DrawingOp): DrawingOp {
  switch (op.type) {
    case 'addObject':
      return { type: 'removeObjects', ids: [op.object.id] }
    case 'updateObject': {
      const prev = docBefore.objects.find((o) => o.id === op.id)
      return prev ? { type: 'updateObject', id: op.id, patch: prev } : { type: 'replaceObjects', objects: docBefore.objects }
    }
    case 'removeObjects': {
      const removed = docBefore.objects.filter((o) => op.ids.includes(o.id))
      return {
        type: 'replaceObjects',
        objects: [...docBefore.objects.filter((o) => !op.ids.includes(o.id)), ...removed],
      }
    }
    case 'replaceObjects':
      return { type: 'replaceObjects', objects: docBefore.objects }
    case 'setLayers':
      return { type: 'setLayers', layers: docBefore.layers }
    case 'setCalibration':
      return { type: 'setCalibration', calibration: docBefore.calibration }
    case 'setBackground':
      return { type: 'setBackground', background: docBefore.background }
    case 'setName':
      return { type: 'setName', name: docBefore.name }
    default:
      return { type: 'replaceObjects', objects: docBefore.objects }
  }
}
