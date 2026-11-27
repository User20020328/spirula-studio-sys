import type { DemoPoint } from '@/domain/workbench/demoSplatDocument'
import type { Vec3 } from '@/services/types'
import type { CropScope, HeightAxis } from '@/domain/workbench/crop/heightCut'

export type RadiusShape = 'sphere' | 'cylinder'
export type RadiusKeep = 'inside' | 'outside'

export interface RadiusClipParams {
  shape: RadiusShape
  center: Vec3
  radius: number
  keep: RadiusKeep
  axis: HeightAxis
  limitHeight?: { min: number; max: number }
  scope: CropScope
}

function axisCoord(p: DemoPoint, axis: HeightAxis): number {
  if (axis.endsWith('X')) return p.x
  if (axis.endsWith('Y')) return p.y
  return p.z
}

export function computeRadiusDeleteMask(
  points: DemoPoint[],
  params: RadiusClipParams,
  selection?: Uint8Array,
  deleted?: Uint8Array,
): Uint8Array {
  const mask = new Uint8Array(points.length)
  if (params.radius <= 0) return mask
  const { center, radius, keep, shape, axis, limitHeight } = params
  for (let i = 0; i < points.length; i++) {
    if (deleted?.[i]) continue
    if (selection && !selection[i]) continue
    const p = points[i]
    let inside = false
    if (shape === 'sphere') {
      const d = Math.hypot(p.x - center.x, p.y - center.y, p.z - center.z)
      inside = d <= radius
    } else {
      const ax = axisCoord(p, axis)
      const cx = axisCoord({ x: center.x, y: center.y, z: center.z }, axis)
      const perp =
        axis.endsWith('X')
          ? Math.hypot(p.y - center.y, p.z - center.z)
          : axis.endsWith('Y')
            ? Math.hypot(p.x - center.x, p.z - center.z)
            : Math.hypot(p.x - center.x, p.y - center.y)
      inside = perp <= radius
      if (limitHeight) {
        const h = ax - cx
        if (h < limitHeight.min || h > limitHeight.max) inside = false
      }
    }
    const remove = keep === 'inside' ? !inside : inside
    if (remove) mask[i] = 1
  }
  return mask
}