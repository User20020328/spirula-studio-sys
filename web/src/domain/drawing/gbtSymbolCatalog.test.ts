import { describe, expect, it } from 'vitest'
import {
  assertGbtCatalogIntegrity,
  GBT_SYMBOLS,
  GBT_UI_CATEGORIES,
  LEGACY_SYMBOL_ALIASES,
  resolveSymbolId,
  searchGbtSymbols,
} from './gbtSymbolCatalog'

describe('gbtSymbolCatalog', () => {
  it('has 98 unique symbols and marks dual_tire as extra', () => {
    const r = assertGbtCatalogIntegrity()
    expect(r.errors).toEqual([])
    expect(r.ok).toBe(true)
    expect(GBT_SYMBOLS).toHaveLength(98)
  })

  it('exposes eight UI categories matching APP', () => {
    expect(GBT_UI_CATEGORIES.map((c) => c.key)).toEqual([
      '机动车',
      '非机动车',
      '人体与牧畜',
      '道路结构与功能',
      '安全设施',
      '土地利用植被及地形',
      '动态痕迹',
      '交通现象与其他',
    ])
  })

  it('maps legacy and scene-symbols ids', () => {
    expect(resolveSymbolId('vehicle_car_top')).toEqual({
      symbolId: 't01_03',
      legacySymbol: false,
      mappedFrom: 'vehicle_car_top',
    })
    expect(resolveSymbolId('car_top').symbolId).toBe('t01_03')
    expect(LEGACY_SYMBOL_ALIASES.north_arrow).toBe('t10_01')
    expect(resolveSymbolId('unknown_old_id')).toEqual({
      symbolId: 'unknown_old_id',
      legacySymbol: true,
    })
  })

  it('searches by name / id / table', () => {
    expect(searchGbtSymbols('客车').some((s) => s.id === 't01_01')).toBe(true)
    expect(searchGbtSymbols('t01_03').some((s) => s.id === 't01_03')).toBe(true)
    expect(searchGbtSymbols('表1', '机动车').length).toBeGreaterThan(0)
  })
})
