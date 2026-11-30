import type { DrawingObject, DrawingTransform, Vec2 } from '@/domain/drawing/types'

export function newDrawingId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

export type ResizeHandle =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'

export interface LocalBounds {
  x: number
  y: number
  width: number
  height: number
}

const MIN_SIZE = 4

export function localBounds(obj: DrawingObject): LocalBounds {
  switch (obj.type) {
    case 'symbol':
    case 'rect':
      return { x: 0, y: 0, width: Math.max(obj.width, MIN_SIZE), height: Math.max(obj.height, MIN_SIZE) }
    case 'ellipse':
      return {
        x: -Math.max(obj.rx, MIN_SIZE / 2),
        y: -Math.max(obj.ry, MIN_SIZE / 2),
        width: Math.max(obj.rx * 2, MIN_SIZE),
        height: Math.max(obj.ry * 2, MIN_SIZE),
      }
    case 'text':
      return { x: 0, y: -18, width: 80, height: 24 }
    case 'line':
    case 'arrow':
    case 'dimension': {
      const minX = Math.min(0, obj.x2)
      const minY = Math.min(0, obj.y2)
      const maxX = Math.max(0, obj.x2)
      const maxY = Math.max(0, obj.y2)
      return {
        x: minX,
        y: minY,
        width: Math.max(maxX - minX, 1),
        height: Math.max(maxY - minY, 1),
      }
    }
    case 'polyline': {
      if (!obj.points.length) return { x: 0, y: 0, width: MIN_SIZE, height: MIN_SIZE }
      const xs = obj.points.map((p) => p.x)
      const ys = obj.points.map((p) => p.y)
      const minX = Math.min(...xs)
      const minY = Math.min(...ys)
      const maxX = Math.max(...xs)
      const maxY = Math.max(...ys)
      return {
        x: minX,
        y: minY,
        width: Math.max(maxX - minX, 1),
        height: Math.max(maxY - minY, 1),
      }
    }
    default:
      return { x: 0, y: 0, width: 40, height: 24 }
  }
}

/** SVG 语义：translate(x,y) rotate(deg) scale(sx,sy) 作用于局部点 */
export function localToWorld(obj: DrawingObject, local: Vec2): Vec2 {
  const t = obj.transform
  const sx = local.x * t.scaleX
  const sy = local.y * t.scaleY
  const rad = (t.rotation * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return {
    x: t.x + sx * cos - sy * sin,
    y: t.y + sx * sin + sy * cos,
  }
}

export function worldToLocal(obj: DrawingObject, world: Vec2): Vec2 {
  const t = obj.transform
  const dx = world.x - t.x
  const dy = world.y - t.y
  const rad = (-t.rotation * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const rx = dx * cos - dy * sin
  const ry = dx * sin + dy * cos
  const sx = t.scaleX || 1e-8
  const sy = t.scaleY || 1e-8
  return { x: rx / sx, y: ry / sy }
}

export function objectWorldPoints(obj: DrawingObject): Vec2[] {
  switch (obj.type) {
    case 'line':
    case 'arrow':
    case 'dimension':
      return [localToWorld(obj, { x: 0, y: 0 }), localToWorld(obj, { x: obj.x2, y: obj.y2 })]
    case 'polyline':
      return obj.points.map((p) => localToWorld(obj, p))
    case 'rect':
    case 'symbol': {
      const w = obj.type === 'rect' || obj.type === 'symbol' ? obj.width : 0
      const h = obj.type === 'rect' || obj.type === 'symbol' ? obj.height : 0
      return [
        localToWorld(obj, { x: 0, y: 0 }),
        localToWorld(obj, { x: w, y: 0 }),
        localToWorld(obj, { x: w, y: h }),
        localToWorld(obj, { x: 0, y: h }),
      ]
    }
    case 'ellipse':
      return [
        localToWorld(obj, { x: -obj.rx, y: -obj.ry }),
        localToWorld(obj, { x: obj.rx, y: obj.ry }),
      ]
    case 'text':
      return [localToWorld(obj, { x: 0, y: 0 })]
    default:
      return [localToWorld(obj, { x: 0, y: 0 })]
  }
}

function distToSegment(p: Vec2, a: Vec2, b: Vec2) {
  const vx = b.x - a.x
  const vy = b.y - a.y
  const len2 = vx * vx + vy * vy
  if (len2 < 1e-8) return Math.hypot(p.x - a.x, p.y - a.y)
  let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy))
}

export function hitTestObject(obj: DrawingObject, point: Vec2, pad = 6): boolean {
  const local = worldToLocal(obj, point)
  // pad in world → approximate in local using average scale
  const avgScale = Math.max(Math.abs(obj.transform.scaleX), Math.abs(obj.transform.scaleY), 1e-6)
  const localPad = pad / avgScale

  if (obj.type === 'rect' || obj.type === 'symbol') {
    const w = obj.width
    const h = obj.height
    return local.x >= -localPad && local.x <= w + localPad && local.y >= -localPad && local.y <= h + localPad
  }
  if (obj.type === 'ellipse') {
    const dx = local.x / Math.max(obj.rx, 1)
    const dy = local.y / Math.max(obj.ry, 1)
    return dx * dx + dy * dy <= 1.15
  }
  if (obj.type === 'text') {
    return local.x >= -localPad && local.x <= 80 + localPad && local.y >= -18 - localPad && local.y <= 6 + localPad
  }
  if (obj.type === 'line' || obj.type === 'arrow' || obj.type === 'dimension') {
    return distToSegment(local, { x: 0, y: 0 }, { x: obj.x2, y: obj.y2 }) <= localPad
  }
  if (obj.type === 'polyline') {
    for (let i = 0; i < obj.points.length - 1; i++) {
      if (distToSegment(local, obj.points[i], obj.points[i + 1]) <= localPad) return true
    }
    return false
  }
  return false
}

export function flipObject(obj: DrawingObject, axis: 'h' | 'v'): DrawingObject {
  if (obj.type === 'line' || obj.type === 'arrow' || obj.type === 'dimension') {
    if (axis === 'h') return { ...obj, x2: -obj.x2 }
    return { ...obj, y2: -obj.y2 }
  }
  if (obj.type === 'polyline') {
    const b = localBounds(obj)
    const cx = b.x + b.width / 2
    const cy = b.y + b.height / 2
    const points =
      axis === 'h'
        ? obj.points.map((p) => ({ x: 2 * cx - p.x, y: p.y }))
        : obj.points.map((p) => ({ x: p.x, y: 2 * cy - p.y }))
    return { ...obj, points }
  }
  // boxed types: negative scale around visual center
  const b = localBounds(obj)
  const cx = b.x + b.width / 2
  const cy = b.y + b.height / 2
  const centerWorld = localToWorld(obj, { x: cx, y: cy })
  const nextT: DrawingTransform = {
    ...obj.transform,
    scaleX: axis === 'h' ? -obj.transform.scaleX : obj.transform.scaleX,
    scaleY: axis === 'v' ? -obj.transform.scaleY : obj.transform.scaleY,
  }
  const flipped: DrawingObject = { ...obj, transform: nextT }
  const newCenter = localToWorld(flipped, { x: cx, y: cy })
  return {
    ...flipped,
    transform: {
      ...nextT,
      x: nextT.x + (centerWorld.x - newCenter.x),
      y: nextT.y + (centerWorld.y - newCenter.y),
    },
  }
}

function handleLocalPoint(bounds: LocalBounds, handle: ResizeHandle): Vec2 {
  const { x, y, width: w, height: h } = bounds
  switch (handle) {
    case 'nw':
      return { x, y }
    case 'n':
      return { x: x + w / 2, y }
    case 'ne':
      return { x: x + w, y }
    case 'e':
      return { x: x + w, y: y + h / 2 }
    case 'se':
      return { x: x + w, y: y + h }
    case 's':
      return { x: x + w / 2, y: y + h }
    case 'sw':
      return { x, y: y + h }
    case 'w':
      return { x, y: y + h / 2 }
  }
}

function oppositeHandle(handle: ResizeHandle): ResizeHandle {
  const map: Record<ResizeHandle, ResizeHandle> = {
    nw: 'se',
    n: 's',
    ne: 'sw',
    e: 'w',
    se: 'nw',
    s: 'n',
    sw: 'ne',
    w: 'e',
  }
  return map[handle]
}

function reanchorOpposite(
  before: DrawingObject,
  after: DrawingObject,
  handle: ResizeHandle,
): DrawingObject {
  const opp = oppositeHandle(handle)
  const oppWorld = localToWorld(before, handleLocalPoint(localBounds(before), opp))
  const probe: DrawingObject = { ...after, transform: { ...after.transform, x: 0, y: 0 } }
  const oppAfterAtOrigin = localToWorld(probe, handleLocalPoint(localBounds(after), opp))
  return {
    ...after,
    transform: {
      ...after.transform,
      x: oppWorld.x - oppAfterAtOrigin.x,
      y: oppWorld.y - oppAfterAtOrigin.y,
    },
  }
}

/** 以对边固定点为锚，按局部指针位置缩放（非等比例） */
export function resizeByHandle(
  obj: DrawingObject,
  handle: ResizeHandle,
  worldPointer: Vec2,
): DrawingObject {
  const startBounds = localBounds(obj)
  const pointerLocal = worldToLocal(obj, worldPointer)

  let newX = startBounds.x
  let newY = startBounds.y
  let newW = startBounds.width
  let newH = startBounds.height

  const affectX =
    handle === 'nw' || handle === 'ne' || handle === 'sw' || handle === 'se' || handle === 'e' || handle === 'w'
  const affectY =
    handle === 'nw' || handle === 'ne' || handle === 'sw' || handle === 'se' || handle === 'n' || handle === 's'

  if (affectX) {
    if (handle === 'e' || handle === 'ne' || handle === 'se') {
      newW = Math.max(MIN_SIZE, pointerLocal.x - startBounds.x)
      newX = startBounds.x
    } else {
      const right = startBounds.x + startBounds.width
      newX = Math.min(pointerLocal.x, right - MIN_SIZE)
      newW = right - newX
    }
  }
  if (affectY) {
    if (handle === 's' || handle === 'se' || handle === 'sw') {
      newH = Math.max(MIN_SIZE, pointerLocal.y - startBounds.y)
      newY = startBounds.y
    } else {
      const bottom = startBounds.y + startBounds.height
      newY = Math.min(pointerLocal.y, bottom - MIN_SIZE)
      newH = bottom - newY
    }
  }

  const scaleX = newW / Math.max(startBounds.width, 1e-6)
  const scaleY = newH / Math.max(startBounds.height, 1e-6)

  if (obj.type === 'symbol' || obj.type === 'rect') {
    const next = {
      ...obj,
      width: Math.max(MIN_SIZE, startBounds.width * scaleX),
      height: Math.max(MIN_SIZE, startBounds.height * scaleY),
      transform: { ...obj.transform },
    }
    return reanchorOpposite(obj, next, handle)
  }

  if (obj.type === 'ellipse') {
    const nextRx = Math.max(MIN_SIZE / 2, obj.rx * scaleX)
    const nextRy = Math.max(MIN_SIZE / 2, obj.ry * scaleY)
    const next = { ...obj, rx: nextRx, ry: nextRy, transform: { ...obj.transform } }
    return reanchorOpposite(obj, next, handle)
  }

  if (obj.type === 'polyline') {
    const points = obj.points.map((p) => ({
      x: newX + (p.x - startBounds.x) * scaleX,
      y: newY + (p.y - startBounds.y) * scaleY,
    }))
    const next = { ...obj, points, transform: { ...obj.transform } }
    return reanchorOpposite(obj, next, handle)
  }

  if (obj.type === 'text') {
    const next = {
      ...obj,
      transform: {
        ...obj.transform,
        scaleX: obj.transform.scaleX * scaleX,
        scaleY: obj.transform.scaleY * scaleY,
      },
    }
    return reanchorOpposite(obj, next, handle)
  }

  return obj
}

/** 绕局部包围盒中心旋转到指针方向 */
export function rotateByHandle(
  obj: DrawingObject,
  worldPointer: Vec2,
  startAngleDeg: number,
  startPointerAngleDeg: number,
): DrawingObject {
  const b = localBounds(obj)
  const centerLocal = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  const centerWorld = localToWorld(obj, centerLocal)
  const ang = (Math.atan2(worldPointer.y - centerWorld.y, worldPointer.x - centerWorld.x) * 180) / Math.PI
  const delta = ang - startPointerAngleDeg
  const next: DrawingObject = {
    ...obj,
    transform: {
      ...obj.transform,
      rotation: startAngleDeg + delta,
    },
  }
  const newCenter = localToWorld(next, centerLocal)
  return {
    ...next,
    transform: {
      ...next.transform,
      x: next.transform.x + (centerWorld.x - newCenter.x),
      y: next.transform.y + (centerWorld.y - newCenter.y),
    },
  }
}

export function pointerAngleAboutObject(obj: DrawingObject, worldPointer: Vec2): number {
  const b = localBounds(obj)
  const center = localToWorld(obj, { x: b.x + b.width / 2, y: b.y + b.height / 2 })
  return (Math.atan2(worldPointer.y - center.y, worldPointer.x - center.x) * 180) / Math.PI
}

/** 直线端点编辑：endpoint 0=起点，1=终点 */
export function setLineEndpoint(obj: DrawingObject, endpoint: 0 | 1, worldPointer: Vec2): DrawingObject {
  if (obj.type !== 'line' && obj.type !== 'arrow' && obj.type !== 'dimension') return obj
  const startW = localToWorld(obj, { x: 0, y: 0 })
  const endW = localToWorld(obj, { x: obj.x2, y: obj.y2 })
  if (endpoint === 0) {
    // move start, keep end fixed in world
    const dx = endW.x - worldPointer.x
    const dy = endW.y - worldPointer.y
    return {
      ...obj,
      transform: { ...obj.transform, x: worldPointer.x, y: worldPointer.y, rotation: 0, scaleX: 1, scaleY: 1 },
      x2: dx,
      y2: dy,
    }
  }
  // move end, keep start
  return {
    ...obj,
    transform: { ...obj.transform, x: startW.x, y: startW.y, rotation: 0, scaleX: 1, scaleY: 1 },
    x2: worldPointer.x - startW.x,
    y2: worldPointer.y - startW.y,
  }
}

export function setPolylineVertex(obj: DrawingObject, index: number, worldPointer: Vec2): DrawingObject {
  if (obj.type !== 'polyline') return obj
  if (index < 0 || index >= obj.points.length) return obj
  const local = worldToLocal(obj, worldPointer)
  const points = obj.points.map((p, i) => (i === index ? local : p))
  return { ...obj, points }
}

export function resizeHandlePositions(bounds: LocalBounds): Record<ResizeHandle, Vec2> {
  return {
    nw: handleLocalPoint(bounds, 'nw'),
    n: handleLocalPoint(bounds, 'n'),
    ne: handleLocalPoint(bounds, 'ne'),
    e: handleLocalPoint(bounds, 'e'),
    se: handleLocalPoint(bounds, 'se'),
    s: handleLocalPoint(bounds, 's'),
    sw: handleLocalPoint(bounds, 'sw'),
    w: handleLocalPoint(bounds, 'w'),
  }
}

export function rotateHandleLocal(bounds: LocalBounds, offset = 28): Vec2 {
  return { x: bounds.x + bounds.width / 2, y: bounds.y - offset }
}

export function cloneObject(obj: DrawingObject, dx = 16, dy = 16): DrawingObject {
  const id = newDrawingId(obj.type)
  return {
    ...obj,
    id,
    transform: { ...obj.transform, x: obj.transform.x + dx, y: obj.transform.y + dy },
  }
}

export function screenToCanvas(
  clientX: number,
  clientY: number,
  svg: SVGSVGElement,
  pan: Vec2,
  zoom: number,
): Vec2 {
  const rect = svg.getBoundingClientRect()
  return {
    x: (clientX - rect.left - pan.x) / zoom,
    y: (clientY - rect.top - pan.y) / zoom,
  }
}

export function isObjectEditable(
  obj: DrawingObject,
  layers: { id: string; visible: boolean; locked: boolean }[],
): boolean {
  const layer = layers.find((l) => l.id === obj.layerId)
  if (!layer?.visible || layer.locked) return false
  if (obj.locked) return false
  return true
}
