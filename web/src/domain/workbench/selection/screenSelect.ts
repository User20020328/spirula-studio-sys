import type { DemoPoint } from '@/domain/workbench/demoSplatDocument'

export interface ScreenPoint {
  x: number
  y: number
}

export interface NormalizedRect {
  x1: number
  y1: number
  x2: number
  y2: number
}

function inRect(nx: number, ny: number, r: NormalizedRect) {
  const minX = Math.min(r.x1, r.x2)
  const maxX = Math.max(r.x1, r.x2)
  const minY = Math.min(r.y1, r.y2)
  const maxY = Math.max(r.y1, r.y2)
  return nx >= minX && nx <= maxX && ny >= minY && ny <= maxY
}

function inEllipse(nx: number, ny: number, r: NormalizedRect) {
  const cx = (r.x1 + r.x2) / 2
  const cy = (r.y1 + r.y2) / 2
  const rx = Math.abs(r.x2 - r.x1) / 2 || 0.01
  const ry = Math.abs(r.y2 - r.y1) / 2 || 0.01
  const dx = (nx - cx) / rx
  const dy = (ny - cy) / ry
  return dx * dx + dy * dy <= 1
}

function pointInPolygon(nx: number, ny: number, poly: ScreenPoint[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x
    const yi = poly[i].y
    const xj = poly[j].x
    const yj = poly[j].y
    const intersect = yi > ny !== yj > ny && nx < ((xj - xi) * (ny - yi)) / (yj - yi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  if (dx === 0 && dy === 0) return Math.hypot(px - ax, py - ay)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

export function projectPointsNormalized(
  points: DemoPoint[],
  worldToNdc: (p: DemoPoint) => { x: number; y: number; z: number } | null,
  deleted?: Uint8Array,
): { index: number; x: number; y: number; z: number }[] {
  const projected: { index: number; x: number; y: number; z: number }[] = []
  for (let i = 0; i < points.length; i++) {
    if (deleted?.[i]) continue
    const ndc = worldToNdc(points[i])
    if (!ndc || ndc.z < -1 || ndc.z > 1) continue
    projected.push({ index: i, x: ndc.x, y: ndc.y, z: ndc.z })
  }
  return projected
}

export function selectByRect(
  projected: { index: number; x: number; y: number; z: number }[],
  rect: NormalizedRect,
  shape: 'rect' | 'ellipse',
  visibleOnly: boolean,
): number[] {
  const test = (p: { x: number; y: number }) =>
    shape === 'ellipse' ? inEllipse(p.x, p.y, rect) : inRect(p.x, p.y, rect)
  if (visibleOnly) {
    const sorted = [...projected].sort((a, b) => a.z - b.z)
    for (const p of sorted) if (test(p)) return [p.index]
    return []
  }
  return projected.filter((p) => test(p)).map((p) => p.index)
}

export function selectByPolygon(projected: { index: number; x: number; y: number }[], poly: ScreenPoint[]): number[] {
  return projected.filter((p) => pointInPolygon(p.x, p.y, poly)).map((p) => p.index)
}

export function selectByLasso(
  projected: { index: number; x: number; y: number }[],
  lasso: ScreenPoint[],
  threshold = 0.03,
): number[] {
  return projected
    .filter((p) => lasso.some((_, i) => {
      if (i === 0) return false
      return distToSegment(p.x, p.y, lasso[i - 1].x, lasso[i - 1].y, lasso[i].x, lasso[i].y) <= threshold
    }) || pointInPolygon(p.x, p.y, lasso))
    .map((p) => p.index)
}

export function selectByBrush(
  projected: { index: number; x: number; y: number }[],
  center: ScreenPoint,
  radiusNdc: number,
): number[] {
  return projected.filter((p) => Math.hypot(p.x - center.x, p.y - center.y) <= radiusNdc).map((p) => p.index)
}