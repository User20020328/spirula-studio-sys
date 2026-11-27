import { describe, expect, it } from 'vitest'
import { fieldsFromCase, mergeCaseFieldsIntoReport } from '@/domain/caseReportSync'
import type { Project } from '@/services/types'

const project: Project = {
  id: 'p1',
  name: '演示案件',
  code: 'C1',
  location: '演示地点甲',
  description: '简要',
  status: 'active',
  accidentOccurredAt: '2026-01-01T10:00:00.000Z',
  assigneeName: '承办甲',
  createdAt: '',
  updatedAt: '',
}

describe('caseReportSync', () => {
  it('only maps location to place', () => {
    expect(fieldsFromCase(project)).toEqual({ place: '演示地点甲' })
  })

  it('does not overwrite filled place unless requested', () => {
    const merged = mergeCaseFieldsIntoReport({ place: '已手改地点', date: '2026-01-02' }, project)
    expect(merged.place).toBe('已手改地点')
    const forced = mergeCaseFieldsIntoReport({ place: '已手改地点' }, project, { overwriteKeys: ['place'] })
    expect(forced.place).toBe('演示地点甲')
  })

  it('fills empty place from case', () => {
    const merged = mergeCaseFieldsIntoReport({ place: '', surveyor: '勘查员' }, project)
    expect(merged.place).toBe('演示地点甲')
    expect(merged.surveyor).toBe('勘查员')
  })
})
