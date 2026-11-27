import { describe, expect, it } from 'vitest'
import { createEmptyDrawing, DEFAULT_STYLE } from './types'
import { applyDrawingOp, invertDrawingOp } from './ops'

describe('drawing ops', () => {
  it('add and undo via invert', () => {
    const doc = createEmptyDrawing('r1', 'd1')
    const obj = {
      id: 'line-1',
      type: 'line' as const,
      layerId: 'layer-road',
      transform: { x: 10, y: 10, rotation: 0, scaleX: 1, scaleY: 1 },
      style: DEFAULT_STYLE,
      x2: 40,
      y2: 0,
    }
    const op = { type: 'addObject' as const, object: obj }
    const next = applyDrawingOp(doc, op)
    expect(next.objects).toHaveLength(1)
    const back = applyDrawingOp(next, invertDrawingOp(doc, op))
    expect(back.objects).toHaveLength(0)
  })
})
