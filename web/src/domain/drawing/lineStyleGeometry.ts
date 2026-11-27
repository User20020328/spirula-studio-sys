import type { Vec2 } from './types'
import { LINE_DASH_IMPL, type LineStyleCode, getLineStyleDef, lineWidthDocPx } from './lineStyles'

export interface StrokeGeometry {
  /** SVG/canvas path 点列（开放折线） */
  points: Vec2[]
  /** canvas setLineDash / SVG strokeDasharray；实线/波浪/双折为空 */
  dashArray: number[]
  lineWidth: number
}

function len(a: Vec2, b: Vec2) {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function lerp(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

function unitPerp(a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const L = Math.hypot(dx, dy) || 1
  return { x: -dy / L, y: dx / L }
}

/**
 * C：沿线段连续正弦波浪（非 PathEffect/dash）。
 * 波长/振幅随线宽缩放；短段至少半个周期，保证可见起伏。
 */
export function buildWavePoints(a: Vec2, b: Vec2, lineWidth: number): Vec2[] {
  const L = len(a, b)
  if (L < 1e-6) return [a, b]
  const amp = Math.max(lineWidth * 1.8, 2)
  const wavelength = Math.max(lineWidth * 10, 12)
  const cycles = Math.max(0.5, L / wavelength)
  const samples = Math.max(8, Math.ceil(cycles * 16))
  const n = unitPerp(a, b)
  const pts: Vec2[] = []
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const p = lerp(a, b, t)
    const offset = Math.sin(t * cycles * Math.PI * 2) * amp
    pts.push({ x: p.x + n.x * offset, y: p.y + n.y * offset })
  }
  return pts
}

/**
 * D：沿线段连续双折锯齿。
 * 短段规则：长度不足以放下完整双折单元时，仍绘制一个居中的缩小双折，避免退化为虚线。
 */
export function buildZigzagPoints(a: Vec2, b: Vec2, lineWidth: number): Vec2[] {
  const L = len(a, b)
  if (L < 1e-6) return [a, b]
  const amp = Math.max(lineWidth * 2.2, 2.5)
  const unit = Math.max(lineWidth * 14, 18)
  const n = unitPerp(a, b)
  const count = Math.max(1, Math.floor(L / unit))
  const step = L / count
  const pts: Vec2[] = [a]
  for (let i = 0; i < count; i++) {
    const t0 = (i * step) / L
    const t1 = ((i + 0.25) * step) / L
    const t2 = ((i + 0.5) * step) / L
    const t3 = ((i + 0.75) * step) / L
    const t4 = ((i + 1) * step) / L
    const p1 = lerp(a, b, Math.min(1, t1))
    const p2 = lerp(a, b, Math.min(1, t2))
    const p3 = lerp(a, b, Math.min(1, t3))
    const p4 = lerp(a, b, Math.min(1, t4))
    // 双折：上折 → 回中 → 下折 → 回中（对称锯齿）
    pts.push(
      { x: p1.x + n.x * amp, y: p1.y + n.y * amp },
      { x: p2.x, y: p2.y },
      { x: p3.x - n.x * amp, y: p3.y - n.y * amp },
      { x: p4.x, y: p4.y },
    )
    void t0
  }
  if (pts[pts.length - 1].x !== b.x || pts[pts.length - 1].y !== b.y) pts.push(b)
  return pts
}

/** 将多段折线逐段套用波浪/双折，再拼成连续点列 */
export function transformPolyline(
  points: Vec2[],
  code: LineStyleCode,
  lineWidth: number,
): Vec2[] {
  const def = getLineStyleDef(code)
  if (!def || (def.geometry !== 'wave' && def.geometry !== 'zigzag') || points.length < 2) {
    return points
  }
  const out: Vec2[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const seg =
      def.geometry === 'wave'
        ? buildWavePoints(points[i], points[i + 1], lineWidth)
        : buildZigzagPoints(points[i], points[i + 1], lineWidth)
    if (i > 0) seg.shift()
    out.push(...seg)
  }
  return out
}

export function dashArrayForCode(code: LineStyleCode | undefined): number[] {
  const def = getLineStyleDef(code)
  if (!def) return []
  if (def.geometry === 'dash') {
    const { dash, gap } = LINE_DASH_IMPL.F
    return [dash, gap]
  }
  if (def.geometry === 'dashDot') {
    const { long, gap, dot } = LINE_DASH_IMPL.G
    return [long, gap, dot, gap]
  }
  return []
}

export function resolveStrokeGeometry(opts: {
  code?: LineStyleCode
  points: Vec2[]
  paperLineWidthBMm?: number
  /** 无标准代号时的自定义线宽（文档 px） */
  customStrokeWidth?: number
}): StrokeGeometry {
  const { code, points, paperLineWidthBMm, customStrokeWidth } = opts
  const lineWidth = lineWidthDocPx(code, paperLineWidthBMm, customStrokeWidth)
  if (!code || points.length < 2) {
    return { points, dashArray: [], lineWidth }
  }
  const def = getLineStyleDef(code)
  if (!def) return { points, dashArray: [], lineWidth }

  if (def.geometry === 'wave' || def.geometry === 'zigzag') {
    return {
      points: transformPolyline(points, code, lineWidth),
      dashArray: [],
      lineWidth,
    }
  }

  return {
    points,
    dashArray: dashArrayForCode(code),
    lineWidth,
  }
}

export function pointsToSvgPath(points: Vec2[], closed = false): string {
  if (!points.length) return ''
  let d = `M${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length; i++) d += ` L${points[i].x} ${points[i].y}`
  if (closed) d += ' Z'
  return d
}
