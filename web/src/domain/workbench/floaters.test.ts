import { describe, expect, it } from 'vitest'
import { analyzeFloaters } from '@/domain/workbench/floaters'

describe('floaters', () => {
  it('marks smaller components as candidates', () => {
    const points = [
      ...Array.from({ length: 10 }, (_, i) => ({ x: i * 0.1, y: 0, z: 0 })),
      { x: 5, y: 2, z: 0 },
    ]
    const result = analyzeFloaters(points, undefined, { cellSize: 0.5, keepLargestN: 1 })
    expect(result.candidate[10]).toBe(1)
    expect(result.candidate[0]).toBe(0)
  })
})