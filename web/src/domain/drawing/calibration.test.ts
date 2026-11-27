import { describe, expect, it } from 'vitest'
import { applyCalibration, dimensionLabel, pixelsToReal, isTextScaleCalibrated } from './calibration'

describe('drawing calibration', () => {
  it('does not treat scale text as calibrated', () => {
    expect(isTextScaleCalibrated('1:300')).toBe(false)
    expect(isTextScaleCalibrated('已按比例')).toBe(false)
  })

  it('converts pixels only when calibrated', () => {
    const cal = applyCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 10, 'm')
    expect(cal.status).toBe('calibrated')
    expect(pixelsToReal(50, cal)).toEqual({ value: 5, unit: 'm' })
    expect(pixelsToReal(50, { status: 'uncalibrated', unit: 'm' })).toBeNull()
  })

  it('dimension label shows 未校准 without calibration', () => {
    expect(dimensionLabel({ x: 0, y: 0 }, { x: 40, y: 0 }, { status: 'uncalibrated', unit: 'm' })).toBe('未校准')
  })
})
