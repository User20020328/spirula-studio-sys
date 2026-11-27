import type { DrawingObject, Vec2 } from '@/domain/drawing/types'

export function newDrawingId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

export function objectWorldPoints(obj: DrawingObject): Vec2[] {
  const t = obj.transform
  switch (obj.type) {
    case 'line':
    case 'arrow':
    case 'dimension':
      return [
        { x: t.x, y: t.y },
        { x: t.x + obj.x2, y: t.y + obj.y2 },
      ]
    case 'polyline':
      return obj.points.map((p) => ({ x: t.x + p.x, y: t.y + p.y }))
    case 'rect':
      return [
        { x: t.x, y: t.y },
        { x: t.x + obj.width, y: t.y },
        { x: t.x + obj.width, y: t.y + obj.height },
        { x: t.x, y: t.y + obj.height },
      ]
    case 'ellipse':
      return [
        { x: t.x - obj.rx, y: t.y - obj.ry },
        { x: t.x + obj.rx, y: t.y + obj.ry },
      ]
    case 'text':
    case 'symbol':
      return [{ x: t.x, y: t.y }]
    default:
      return [{ x: t.x, y: t.y }]
  }
}

export function hitTestObject(obj: DrawingObject, point: Vec2, pad = 6): boolean {
  const pts = objectWorldPoints(obj)
  if (obj.type === 'rect') {
    const minX = Math.min(...pts.map((p) => p.x))
    const maxX = Math.max(...pts.map((p) => p.x))
    const minY = Math.min(...pts.map((p) => p.y))
    const maxY = Math.max(...pts.map((p) => p.y))
    return point.x >= minX - pad && point.x <= maxX + pad && point.y >= minY - pad && point.y <= maxY + pad
  }
  if (obj.type === 'ellipse') {
    const dx = (point.x - obj.transform.x) / Math.max(obj.rx, 1)
    const dy = (point.y - obj.transform.y) / Math.max(obj.ry, 1)
    return dx * dx + dy * dy <= 1.15
  }
  if (obj.type === 'symbol' || obj.type === 'text') {
    const w = obj.type === 'symbol' ? obj.width : 80
    const h = obj.type === 'symbol' ? obj.height : 24
    return (
      point.x >= obj.transform.x - pad &&
      point.x <= obj.transform.x + w + pad &&
      point.y >= obj.transform.y - pad &&
      point.y <= obj.transform.y + h + pad
    )
  }
  // line-like: distance to segments
  for (let i = 0; i < pts.length - 1; i++) {
    if (distToSegment(point, pts[i], pts[i + 1]) <= pad) return true
  }
  return false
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
