import type { SceneImageEdit, SceneRect, SceneVec2, SceneDrawingObject } from './types'

/** 将点绕中心旋转（度，顺时针为正与 CSS 一致时可按需取负） */
export function rotatePoint(p: SceneVec2, cx: number, cy: number, deg: number): SceneVec2 {
  const r = (deg * Math.PI) / 180
  const cos = Math.cos(r)
  const sin = Math.sin(r)
  const x = p.x - cx
  const y = p.y - cy
  return { x: cx + x * cos - y * sin, y: cy + x * sin + y * cos }
}

export function mapPointThroughCrop(p: SceneVec2, crop: SceneRect | undefined): SceneVec2 {
  if (!crop) return p
  return { x: p.x - crop.x, y: p.y - crop.y }
}

/**
 * 裁剪后：标注坐标减去 crop 原点；落在外的对象调用方过滤。
 * 旋转 90/180/270：同步旋转点；任意角则返回 null（调用方应失效校准）。
 */
export function transformObjectsForImageEdit(
  objects: SceneDrawingObject[],
  prev: SceneImageEdit,
  next: SceneImageEdit,
  imageSize: { width: number; height: number },
): { objects: SceneDrawingObject[]; canPreserveMeasure: boolean } {
  const rotDelta = ((next.rotationDeg - prev.rotationDeg) % 360 + 360) % 360
  const orthogonal = rotDelta === 0 || rotDelta === 90 || rotDelta === 180 || rotDelta === 270
  if (!orthogonal) {
    return { objects, canPreserveMeasure: false }
  }

  let w = imageSize.width
  let h = imageSize.height
  const map = (p: SceneVec2): SceneVec2 => {
    let q = { ...p }
    if (prev.crop) q = mapPointThroughCrop(q, undefined) // already in working space
    if (next.crop && next.crop !== prev.crop) {
      q = { x: q.x - (next.crop.x - (prev.crop?.x ?? 0)), y: q.y - (next.crop.y - (prev.crop?.y ?? 0)) }
    }
    if (rotDelta !== 0) {
      const cx = w / 2
      const cy = h / 2
      q = rotatePoint(q, cx, cy, rotDelta)
      if (rotDelta === 90 || rotDelta === 270) {
        // size swap handled by caller updating width/height
      }
    }
    return q
  }

  const nextObjects = objects.map((obj) => mapObject(obj, map))
  return { objects: nextObjects, canPreserveMeasure: true }
}

function mapObject(obj: SceneDrawingObject, map: (p: SceneVec2) => SceneVec2): SceneDrawingObject {
  switch (obj.type) {
    case 'dimension':
      return { ...obj, a: map(obj.a), b: map(obj.b) }
    case 'continuousDimension':
      return { ...obj, points: obj.points.map(map) }
    case 'text':
      return { ...obj, position: map(obj.position) }
    case 'callout':
      return { ...obj, anchor: map(obj.anchor), textPos: map(obj.textPos) }
    case 'arrow':
      return { ...obj, a: map(obj.a), b: map(obj.b) }
    case 'magnifier':
      return {
        ...obj,
        source: mapRect(obj.source, map),
        view: mapRect(obj.view, map),
      }
    case 'overviewBox':
      return { ...obj, rect: mapRect(obj.rect, map) }
    default:
      return obj
  }
}

function mapRect(r: SceneRect, map: (p: SceneVec2) => SceneVec2): SceneRect {
  const a = map({ x: r.x, y: r.y })
  const b = map({ x: r.x + r.width, y: r.y + r.height })
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  }
}

/** CSS filter 字符串（brightness/contrast 相对 0 中性；saturation 0=原色） */
export function imageEditCssFilter(edit: SceneImageEdit): string {
  const b = 1 + edit.brightness
  const c = 1 + edit.contrast
  const s = 1 + edit.saturation
  return `brightness(${b}) contrast(${c}) saturate(${s})`
}

export function cloneImageEdit(edit: SceneImageEdit): SceneImageEdit {
  return {
    ...edit,
    crop: edit.crop ? { ...edit.crop } : undefined,
  }
}
