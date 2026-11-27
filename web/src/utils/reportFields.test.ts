import { describe, expect, it } from 'vitest'
import { mergeAiFill, incompleteFieldKeys } from './reportFields'

describe('mergeAiFill', () => {
  it('only fills blank in blank mode', () => {
    const current = { place: '上海', weather: '', arrive: '' }
    const next = mergeAiFill(current, { weather: '晴', place: '北京' }, 'blank')
    expect(next.place).toBe('上海')
    expect(next.weather).toBe('晴')
  })
})

describe('incompleteFieldKeys', () => {
  it('lists missing required for record', () => {
    const fields = { place: '', date: '2026-01-01', surveyor: '张', north: '北', scale: '' }
    expect(incompleteFieldKeys(fields, 'record')).toContain('place')
    expect(incompleteFieldKeys(fields, 'record')).toContain('scale')
  })

  it('lists missing required for scene', () => {
    const fields = { place: '', date: '2026-01-01', surveyor: '张', north: '北' }
    expect(incompleteFieldKeys(fields, 'scene')).toContain('place')
    expect(incompleteFieldKeys(fields, 'scene')).not.toContain('scale')
  })
})