import { describe, expect, it } from 'vitest'
import {
  buildWavePoints,
  buildZigzagPoints,
  dashArrayForCode,
  resolveStrokeGeometry,
} from './lineStyleGeometry'
import { lineWidthDocPx, paperMmToDocPx, DEFAULT_PAPER_LINE_WIDTH_B_MM } from './lineStyles'

describe('lineStyles / geometry', () => {
  it('thin line ≈ 0.3b', () => {
    const b = paperMmToDocPx(DEFAULT_PAPER_LINE_WIDTH_B_MM)
    const thin = lineWidthDocPx('B')
    expect(thin / b).toBeCloseTo(0.3, 5)
    expect(lineWidthDocPx('A')).toBeCloseTo(b, 5)
  })

  it('C builds continuous wave points (not dash)', () => {
    const pts = buildWavePoints({ x: 0, y: 0 }, { x: 100, y: 0 }, 2)
    expect(pts.length).toBeGreaterThan(8)
    expect(pts.some((p) => Math.abs(p.y) > 0.5)).toBe(true)
    expect(dashArrayForCode('C')).toEqual([])
  })

  it('D builds zigzag even on short segments', () => {
    const short = buildZigzagPoints({ x: 0, y: 0 }, { x: 12, y: 0 }, 2)
    expect(short.length).toBeGreaterThan(3)
    expect(dashArrayForCode('D')).toEqual([])
  })

  it('F/G use implementation dash arrays', () => {
    expect(dashArrayForCode('F')).toEqual([8, 4])
    expect(dashArrayForCode('G')).toEqual([12, 3, 1.5, 3])
  })

  it('resolveStrokeGeometry shares path for A–G', () => {
    const a = resolveStrokeGeometry({
      code: 'A',
      points: [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
      ],
    })
    const c = resolveStrokeGeometry({
      code: 'C',
      points: [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
      ],
    })
    expect(a.points).toHaveLength(2)
    expect(c.points.length).toBeGreaterThan(2)
    expect(c.dashArray).toEqual([])
  })
})
