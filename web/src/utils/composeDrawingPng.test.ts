import { describe, expect, it } from 'vitest'
import { resolveGbtSymbolHref } from '@/domain/drawing/gbtSymbolCatalog'
import { DrawingExportError } from './composeDrawingPng'

describe('composeDrawingPng guards', () => {
  it('lists failed symbol ids in DrawingExportError', () => {
    const err = new DrawingExportError('符号资源加载失败', ['missing_a', 'missing_b'])
    expect(err.failedSymbolIds).toEqual(['missing_a', 'missing_b'])
    expect(err.message).toContain('符号资源加载失败')
  })

  it('resolves known gbt href and rejects unknown', () => {
    expect(resolveGbtSymbolHref('t01_03')).toBe('/gbt11797/svg/t01_03.svg')
    expect(resolveGbtSymbolHref('nope')).toBeUndefined()
  })
})
