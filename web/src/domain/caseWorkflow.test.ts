import { describe, expect, it } from 'vitest'
import { buildCaseWorkflow, closeCaseChecklist, stepsForPath } from '@/domain/caseWorkflow'
import type { Project } from '@/services/types'

function baseProject(patch: Partial<Project> = {}): Project {
  return {
    id: 'p1',
    name: 't',
    code: 'C1',
    location: 'loc',
    description: '',
    status: 'active',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    ...patch,
  }
}

describe('caseWorkflow', () => {
  it('path tails match required structure', () => {
    expect(stepsForPath('rebuild_draw')).toEqual([
      'alarm',
      'confirm',
      'collect',
      'rebuild',
      'drawing',
      'sign',
      'close',
    ])
    expect(stepsForPath('direct_draw')).toEqual(['alarm', 'confirm', 'collect', 'drawing', 'sign', 'close'])
    expect(stepsForPath('direct_close')).toEqual(['alarm', 'confirm', 'collect', 'close'])
  })

  it('old project without workflow fields shows not recorded states', () => {
    const steps = buildCaseWorkflow({
      project: baseProject(),
      assets: [],
      datasets: [],
      training: [],
      models: [],
      reports: [],
      signatures: [],
    })
    expect(steps.find((s) => s.key === 'alarm')?.state).toBe('not_started')
    expect(steps.find((s) => s.key === 'confirm')?.detail).toBe('待确认')
    expect(steps.find((s) => s.key === 'rebuild')?.state).toBe('awaiting_path')
  })

  it('direct_close checklist does not require drawing or sign', () => {
    const project = baseProject({
      workflowPath: 'direct_close',
      accidentConfirmedAt: '2026-01-02',
      collectionConfirmedAt: '2026-01-03',
    })
    const check = closeCaseChecklist({
      project,
      assets: [],
      datasets: [],
      training: [],
      models: [],
      reports: [],
      signatures: [],
    })
    expect(check.ok).toBe(true)
  })

  it('rebuild_draw blocks close without rebuild/drawing/sign', () => {
    const project = baseProject({
      workflowPath: 'rebuild_draw',
      accidentConfirmedAt: '2026-01-02',
      collectionConfirmedAt: '2026-01-03',
    })
    const check = closeCaseChecklist({
      project,
      assets: [],
      datasets: [],
      training: [],
      models: [],
      reports: [],
      signatures: [],
    })
    expect(check.ok).toBe(false)
    expect(check.blockers.some((b) => b.includes('三维重建'))).toBe(true)
  })
})
