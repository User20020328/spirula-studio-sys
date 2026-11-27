import { describe, expect, it } from 'vitest'
import {
  countGeneratedReports,
  mergeSlots,
  canExport,
  meetsMinimumReportRequirement,
} from './projectReports'
import type { Report } from '@/services/types'

describe('projectReports', () => {
  it('counts only generated', () => {
    const reports: Report[] = [
      {
        id: '1',
        projectId: 'p',
        kind: 'scene',
        templateId: 'scene',
        name: '',
        code: '',
        status: 'generated',
        fields: {},
        revision: 1,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: '2',
        projectId: 'p',
        kind: 'record',
        templateId: 'record',
        name: '',
        code: '',
        status: 'draft',
        fields: {},
        revision: 0,
        createdAt: '',
        updatedAt: '',
      },
    ]
    expect(countGeneratedReports(reports)).toBe(1)
  })

  it('merges two slots', () => {
    const slots = mergeSlots('p', [])
    expect(slots).toHaveLength(2)
    expect(slots.map((s) => s.kind)).toEqual(['record', 'scene'])
    expect(slots[0].displayStatus).toBe('not_created')
    expect(meetsMinimumReportRequirement(slots)).toBe(false)
  })

  it('requires at least one report kind', () => {
    const withOne = mergeSlots('p', [
      {
        id: '1',
        projectId: 'p',
        kind: 'record',
        templateId: 'record',
        name: '',
        code: '',
        status: 'draft',
        fields: {},
        revision: 0,
        createdAt: '',
        updatedAt: '',
      },
    ])
    expect(meetsMinimumReportRequirement(withOne)).toBe(true)
  })

  it('canExport requires main image', () => {
    const r: Report = {
      id: '1',
      projectId: 'p',
      kind: 'record',
      templateId: 'record',
      name: '',
      code: '',
      status: 'draft',
      fields: {},
      revision: 0,
      createdAt: '',
      updatedAt: '',
    }
    expect(canExport(r)).toBe(false)
    expect(canExport({ ...r, mainImageAssetId: 'blob:1' })).toBe(true)
  })
})
