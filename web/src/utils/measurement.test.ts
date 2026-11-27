import { describe, expect, it } from 'vitest'
import { distance3, scaleDistance } from './measurement'

describe('measurement', () => {
  it('computes scene distance', () => {
    expect(distance3({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 })).toBe(5)
  })

  it('scales with calibration', () => {
    const d = scaleDistance(10, { sceneDist: 5, realDist: 2 })
    expect(d).toBe(4)
  })

  it('returns null without calibration', () => {
    expect(scaleDistance(10, null)).toBeNull()
  })
})