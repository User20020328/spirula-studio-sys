import { describe, expect, it } from 'vitest'
import {
  applySceneCalibration,
  formatSceneMeasure,
  invalidateCalibration,
  measureLength,
} from './calibration'

describe('scene calibration', () => {
  it('does not invent meters when uncalibrated', () => {
    const cal = { status: 'uncalibrated' as const, unit: 'm' as const }
    const m = measureLength({ x: 0, y: 0 }, { x: 100, y: 0 }, cal)
    expect(m?.schematic).toBe(true)
    expect(formatSceneMeasure({ x: 0, y: 0 }, { x: 100, y: 0 }, cal)).toContain('未校准')
    expect(formatSceneMeasure({ x: 0, y: 0 }, { x: 100, y: 0 }, cal)).not.toMatch(/\d+\.\d{2} m$/)
  })

  it('outputs physical length when calibrated', () => {
    const cal = applySceneCalibration({ x: 0, y: 0 }, { x: 100, y: 0 }, 10, 'm', 'img-1')
    expect(cal.status).toBe('calibrated')
    const label = formatSceneMeasure({ x: 0, y: 0 }, { x: 50, y: 0 }, cal)
    expect(label).toBe('5.00 m')
  })

  it('invalidate clears calibrated status', () => {
    const cal = applySceneCalibration({ x: 0, y: 0 }, { x: 10, y: 0 }, 1, 'm', 'w1')
    const next = invalidateCalibration(cal)
    expect(next.status).toBe('needs_recalibration')
  })
})
