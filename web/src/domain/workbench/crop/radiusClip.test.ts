import { describe, expect, it } from 'vitest'
import { computeRadiusDeleteMask } from '@/domain/workbench/crop/radiusClip'

describe('radiusClip', () => {
  const points = [
    { x: 0, y: 0, z: 0 },
    { x: 2, y: 0, z: 0 },
  ]

  it('keeps inside sphere', () => {
    const mask = computeRadiusDeleteMask(
      points,
      { shape: 'sphere', center: { x: 0, y: 0, z: 0 }, radius: 1, keep: 'inside', axis: '+Y', scope: 'whole' },
    )
    expect(mask[0]).toBe(0)
    expect(mask[1]).toBe(1)
  })
})