import type { Vec3 } from '@/services/types'

export function distance3(a: Vec3, b: Vec3) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const dz = a.z - b.z
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

export function scaleDistance(sceneDistance: number, calibration: { sceneDist: number; realDist: number } | null) {
  if (!calibration || calibration.sceneDist <= 0) return null
  return (sceneDistance / calibration.sceneDist) * calibration.realDist
}