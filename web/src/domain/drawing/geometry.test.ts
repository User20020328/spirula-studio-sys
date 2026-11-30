import { describe, expect, it } from 'vitest'
import {
  flipObject,
  hitTestObject,
  localBounds,
  localToWorld,
  pointerAngleAboutObject,
  resizeByHandle,
  rotateByHandle,
  setLineEndpoint,
  worldToLocal,
} from './geometry'
import { DEFAULT_STYLE, type DrawingObject } from './types'

const symbolAt = (overrides?: Partial<DrawingObject>): DrawingObject =>
  ({
    id: 'sym-1',
    type: 'symbol',
    layerId: 'layer-traffic',
    symbolId: 't01_01',
    width: 100,
    height: 50,
    transform: { x: 200, y: 100, rotation: 0, scaleX: 1, scaleY: 1 },
    style: DEFAULT_STYLE,
    ...overrides,
  }) as DrawingObject

describe('drawing geometry', () => {
  it('localBounds for symbol', () => {
    expect(localBounds(symbolAt())).toEqual({ x: 0, y: 0, width: 100, height: 50 })
  })

  it('world/local round-trip with rotation', () => {
    const obj = symbolAt({ transform: { x: 10, y: 20, rotation: 90, scaleX: 1, scaleY: 1 } })
    const world = localToWorld(obj, { x: 40, y: 10 })
    const back = worldToLocal(obj, world)
    expect(back.x).toBeCloseTo(40, 5)
    expect(back.y).toBeCloseTo(10, 5)
  })

  it('hitTest respects rotation', () => {
    const obj = symbolAt({
      width: 80,
      height: 40,
      transform: { x: 100, y: 100, rotation: 90, scaleX: 1, scaleY: 1 },
    })
    // local (40,20) → rotated 90° around (100,100)
    const inside = localToWorld(obj, { x: 40, y: 20 })
    expect(hitTestObject(obj, inside)).toBe(true)
    // far away
    expect(hitTestObject(obj, { x: 400, y: 400 })).toBe(false)
  })

  it('flip h keeps center for symbol', () => {
    const obj = symbolAt()
    const c0 = localToWorld(obj, { x: 50, y: 25 })
    const flipped = flipObject(obj, 'h')
    expect(flipped.transform.scaleX).toBe(-1)
    const c1 = localToWorld(flipped, { x: 50, y: 25 })
    expect(c1.x).toBeCloseTo(c0.x, 4)
    expect(c1.y).toBeCloseTo(c0.y, 4)
  })

  it('resize se grows width/height with nw fixed', () => {
    const obj = symbolAt()
    const nwBefore = localToWorld(obj, { x: 0, y: 0 })
    const next = resizeByHandle(obj, 'se', localToWorld(obj, { x: 150, y: 80 }))
    expect(next.type).toBe('symbol')
    if (next.type !== 'symbol') return
    expect(next.width).toBeGreaterThan(100)
    expect(next.height).toBeGreaterThan(50)
    const nwAfter = localToWorld(next, { x: 0, y: 0 })
    expect(nwAfter.x).toBeCloseTo(nwBefore.x, 3)
    expect(nwAfter.y).toBeCloseTo(nwBefore.y, 3)
  })

  it('rotateByHandle updates rotation around center', () => {
    const obj = symbolAt()
    const startPtr = pointerAngleAboutObject(obj, { x: 250, y: 50 })
    const rotated = rotateByHandle(obj, { x: 300, y: 125 }, 0, startPtr)
    expect(rotated.transform.rotation).not.toBe(0)
    const c0 = localToWorld(obj, { x: 50, y: 25 })
    const c1 = localToWorld(rotated, { x: 50, y: 25 })
    expect(c1.x).toBeCloseTo(c0.x, 3)
    expect(c1.y).toBeCloseTo(c0.y, 3)
  })

  it('setLineEndpoint moves one end and keeps the other', () => {
    const line: DrawingObject = {
      id: 'line-1',
      type: 'line',
      layerId: 'layer-road',
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
      style: DEFAULT_STYLE,
      x2: 100,
      y2: 0,
    }
    const moved = setLineEndpoint(line, 1, { x: 60, y: 80 })
    expect(moved.type).toBe('line')
    if (moved.type !== 'line') return
    expect(moved.transform.x).toBeCloseTo(0)
    expect(moved.transform.y).toBeCloseTo(0)
    expect(moved.x2).toBeCloseTo(60)
    expect(moved.y2).toBeCloseTo(80)
  })
})
