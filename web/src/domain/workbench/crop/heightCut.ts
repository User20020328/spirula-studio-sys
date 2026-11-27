import type { DemoPoint } from '@/domain/workbench/demoSplatDocument'

export type HeightAxis = '+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z'
export type HeightMode = 'below' | 'above' | 'band'
export type CropScope = 'whole' | 'selection'

export interface HeightCutParams {
  axis: HeightAxis
  base: number
  mode: HeightMode
  lower: number
  upper: number
  scope: CropScope
}

export function axisCoordinate(p: DemoPoint, axis: HeightAxis): number {
  switch (axis) {
    case '+X':
    case '-X':
      return p.x
    case '+Y':
    case '-Y':
      return p.y
    case '+Z':
    case '-Z':
      return p.z
  }
}

export function signedHeight(p: DemoPoint, axis: HeightAxis, base: number): number {
  const coord = axisCoordinate(p, axis)
  const sign = axis.startsWith('-') ? -1 : 1
  return sign * (coord - base)
}

export function validateHeightCut(params: HeightCutParams): string | null {
  if (params.mode === 'band' && params.lower > params.upper) return '区间下限不能大于上限'
  return null
}

export function computeHeightDeleteMask(
  points: DemoPoint[],
  params: HeightCutParams,
  selection?: Uint8Array,
  deleted?: Uint8Array,
): Uint8Array {
  const mask = new Uint8Array(points.length)
  const err = validateHeightCut(params)
  if (err) return mask
  for (let i = 0; i < points.length; i++) {
    if (deleted?.[i]) continue
    if (params.scope === 'selection' && !selection?.[i]) continue
    const h = signedHeight(points[i], params.axis, params.base)
    let remove = false
    if (params.mode === 'below') remove = h < params.lower
    else if (params.mode === 'above') remove = h > params.upper
    else remove = h < params.lower || h > params.upper
    if (remove) mask[i] = 1
  }
  return mask
}

export function countMask(mask: Uint8Array) {
  let n = 0
  for (let i = 0; i < mask.length; i++) if (mask[i]) n++
  return n
}