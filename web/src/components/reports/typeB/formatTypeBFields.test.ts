import { describe, expect, it } from 'vitest'
import {
  formatArriveForTypeB,
  formatDrawTimeForTypeB,
  splitNotesForTypeB,
} from './formatTypeBFields'

describe('formatTypeBFields', () => {
  it('formats ISO-like arrive into 年月日时分', () => {
    expect(formatArriveForTypeB('2026-03-20 08:40')).toBe('2026 年 03 月 20 日 08 时 40 分')
  })

  it('keeps blank arrive placeholders', () => {
    expect(formatArriveForTypeB('')).toContain('年')
    expect(formatArriveForTypeB('')).toContain('分')
  })

  it('formats draw date', () => {
    expect(formatDrawTimeForTypeB('2026-03-22')).toBe('2026 年 03 月 22 日')
  })

  it('splits notes into fixed lines', () => {
    const lines = splitNotesForTypeB('第一行内容足够长需要换行测试用的说明文字继续填充。第二段。', 2)
    expect(lines).toHaveLength(2)
    expect(lines[0].length).toBeGreaterThan(0)
  })
})
