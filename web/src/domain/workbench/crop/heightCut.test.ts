import { describe, expect, it } from 'vitest'
import { computeHeightDeleteMask, validateHeightCut } from '@/domain/workbench/crop/heightCut'

describe('heightCut', () => {
  const points = [
    { x: 0, y: 0.2, z: 0 },
    { x: 0, y: 0.8, z: 0 },
  ]

  it('validates band range', () => {
    expect(validateHeightCut({ axis: '+Y', base: 0, mode: 'band', lower: 1, upper: 0, scope: 'whole' })).toBeTruthy()
  })

  it('removes below threshold', () => {
    const mask = computeHeightDeleteMask(points, { axis: '+Y', base: 0, mode: 'below', lower: 0.5, upper: 1, scope: 'whole' })
    expect(mask[0]).toBe(1)
    expect(mask[1]).toBe(0)
  })
})