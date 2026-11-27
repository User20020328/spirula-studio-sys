import type { DrawingCalibration, DrawingUnit, Vec2 } from '@/domain/drawing/types'

export function canvasDistance(a: Vec2, b: Vec2) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return Math.hypot(dx, dy)
}

/** 像素 → 真实长度；未校准时返回 null（禁止把像素当米） */
export function pixelsToReal(
  pixels: number,
  calibration: DrawingCalibration,
): { value: number; unit: DrawingUnit } | null {
  if (calibration.status !== 'calibrated') return null
  if (!calibration.pointA || !calibration.pointB || !calibration.knownLength) return null
  const span = canvasDistance(calibration.pointA, calibration.pointB)
  if (span <= 1e-6) return null
  return {
    value: (pixels / span) * calibration.knownLength,
    unit: calibration.unit,
  }
}

export function formatRealLength(value: number, unit: DrawingUnit) {
  const rounded = Math.round(value * 100) / 100
  return `${rounded} ${unit}`
}

export function dimensionLabel(
  a: Vec2,
  b: Vec2,
  calibration: DrawingCalibration,
  override?: string,
): string {
  if (override?.trim()) return override.trim()
  const px = canvasDistance(a, b)
  const real = pixelsToReal(px, calibration)
  if (!real) return '未校准'
  return formatRealLength(real.value, real.unit)
}

export function applyCalibration(
  pointA: Vec2,
  pointB: Vec2,
  knownLength: number,
  unit: DrawingUnit,
): DrawingCalibration {
  if (knownLength <= 0) {
    return { status: 'uncalibrated', unit }
  }
  if (canvasDistance(pointA, pointB) <= 1e-6) {
    return { status: 'uncalibrated', unit }
  }
  return {
    status: 'calibrated',
    pointA: { ...pointA },
    pointB: { ...pointB },
    knownLength,
    unit,
  }
}

/** 仅填写比例说明文字 ≠ 已校准 */
export function isTextScaleCalibrated(_scaleText: string | undefined) {
  return false
}
