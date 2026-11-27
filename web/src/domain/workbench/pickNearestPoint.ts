import type { DemoPoint } from '@/domain/workbench/demoSplatDocument'
import type { Vec3 } from '@/services/types'

export function pickNearestPoint(
  points: DemoPoint[],
  rayOrigin: Vec3,
  rayDir: Vec3,
  threshold = 0.35,
  visibleOnly = false,
  deleted?: Uint8Array,
): number | null {
  let best: number | null = null
  let bestDist = threshold
  const len = Math.hypot(rayDir.x, rayDir.y, rayDir.z) || 1
  const dx = rayDir.x / len
  const dy = rayDir.y / len
  const dz = rayDir.z / len

  const candidates: { i: number; t: number; perp: number }[] = []

  for (let i = 0; i < points.length; i++) {
    if (deleted?.[i]) continue
    const p = points[i]
    const vx = p.x - rayOrigin.x
    const vy = p.y - rayOrigin.y
    const vz = p.z - rayOrigin.z
    const t = vx * dx + vy * dy + vz * dz
    if (t < 0) continue
    const px = rayOrigin.x + dx * t
    const py = rayOrigin.y + dy * t
    const pz = rayOrigin.z + dz * t
    const perp = Math.hypot(p.x - px, p.y - py, p.z - pz)
    if (perp <= threshold) candidates.push({ i, t, perp })
  }

  if (!candidates.length) return null
  candidates.sort((a, b) => (visibleOnly ? a.t - b.t : a.perp - b.perp))
  const pick = candidates[0]
  if (pick.perp <= bestDist) best = pick.i
  return best
}