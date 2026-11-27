import { describe, expect, it } from 'vitest'
import { pickNearestPoint } from '@/domain/workbench/pickNearestPoint'

describe('pickNearestPoint', () => {
  const points = [
    { x: 0, y: 0, z: 0 },
    { x: 2, y: 0, z: 0 },
  ]

  it('picks along ray', () => {
    const idx = pickNearestPoint(points, { x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 0.5)
    expect(idx).toBe(0)
  })

  it('returns null when too far', () => {
    const idx = pickNearestPoint(points, { x: -1, y: 5, z: 0 }, { x: 1, y: 0, z: 0 }, 0.1)
    expect(idx).toBeNull()
  })
})