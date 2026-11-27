import { describe, expect, it } from 'vitest'
import { caseStatusLabel, displayOrUnfilled } from '@/domain/caseCopy'

describe('caseCopy helpers', () => {
  it('maps project status to case handling labels', () => {
    expect(caseStatusLabel('active')).toBe('处理中')
    expect(caseStatusLabel('archived')).toBe('已归档')
  })

  it('shows 未填写 for missing optional case fields', () => {
    expect(displayOrUnfilled(undefined)).toBe('未填写')
    expect(displayOrUnfilled('')).toBe('未填写')
    expect(displayOrUnfilled('  ')).toBe('未填写')
    expect(displayOrUnfilled('演示承办员甲')).toBe('演示承办员甲')
  })
})
