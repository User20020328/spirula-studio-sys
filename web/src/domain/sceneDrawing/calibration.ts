import type { SceneCalibration, SceneUnit, SceneVec2 } from './types'

export function pixelsPerUnit(cal: SceneCalibration): number | null {
  if (cal.status !== 'calibrated' || !cal.pointA || !cal.pointB || !cal.knownLength || cal.knownLength <= 0) {
    return null
  }
  const px = Math.hypot(cal.pointB.x - cal.pointA.x, cal.pointB.y - cal.pointA.y)
  if (px < 1e-6) return null
  return px / cal.knownLength
}

export function measureLength(
  a: SceneVec2,
  b: SceneVec2,
  cal: SceneCalibration,
): { value: number; unit: SceneUnit; schematic: boolean } | null {
  const distPx = Math.hypot(b.x - a.x, b.y - a.y)
  const ppu = pixelsPerUnit(cal)
  if (ppu == null) {
    return { value: distPx, unit: cal.unit, schematic: true }
  }
  return { value: distPx / ppu, unit: cal.unit, schematic: false }
}

export function formatSceneMeasure(
  a: SceneVec2,
  b: SceneVec2,
  cal: SceneCalibration,
  labelOverride?: string,
): string {
  if (labelOverride?.trim()) return labelOverride.trim()
  const m = measureLength(a, b, cal)
  if (!m) return ''
  if (m.schematic) return `示意（未校准） ${m.value.toFixed(0)}px`
  const u = m.unit
  const v = m.value
  if (u === 'm') return `${v.toFixed(2)} m`
  if (u === 'cm') return `${v.toFixed(1)} cm`
  return `${v.toFixed(0)} mm`
}

export function applySceneCalibration(
  a: SceneVec2,
  b: SceneVec2,
  knownLength: number,
  unit: SceneUnit,
  workingImageId?: string,
): SceneCalibration {
  return {
    status: 'calibrated',
    pointA: a,
    pointB: b,
    knownLength,
    unit,
    boundWorkingImageId: workingImageId,
  }
}

/** 换底图 / 无法保真的变换 → 强制重新校准 */
export function invalidateCalibration(cal: SceneCalibration): SceneCalibration {
  return {
    ...cal,
    status: 'needs_recalibration',
    boundWorkingImageId: undefined,
  }
}

export function ensureCalibrationBound(cal: SceneCalibration, workingImageId?: string): SceneCalibration {
  if (cal.status !== 'calibrated') return cal
  if (!workingImageId || cal.boundWorkingImageId === workingImageId) return cal
  return invalidateCalibration(cal)
}
