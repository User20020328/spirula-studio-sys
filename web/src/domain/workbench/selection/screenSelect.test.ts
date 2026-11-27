import { describe, expect, it } from 'vitest'
import { selectByRect } from '@/domain/workbench/selection/screenSelect'

describe('selectByRect', () => {
  const projected = [
    { index: 0, x: 0, y: 0, z: 0.5 },
    { index: 1, x: 0.5, y: 0.5, z: 0.5 },
    { index: 2, x: 2, y: 2, z: 0.5 },
  ]

  it('includes points inside rectangle when not visible-only', () => {
    const indices = selectByRect(projected, { x1: -1, y1: -1, x2: 1, y2: 1 }, 'rect', false)
    expect(indices).toContain(0)
    expect(indices).toContain(1)
    expect(indices).not.toContain(2)
  })

  it('picks topmost point when visible-only', () => {
    const stacked = [
      { index: 10, x: 0, y: 0, z: 0.9 },
      { index: 11, x: 0, y: 0, z: 0.1 },
    ]
    const indices = selectByRect(stacked, { x1: -0.5, y1: -0.5, x2: 0.5, y2: 0.5 }, 'rect', true)
    expect(indices).toEqual([11])
  })
})