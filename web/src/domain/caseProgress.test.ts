import { describe, expect, it } from 'vitest'
import { buildCaseProgress } from '@/domain/caseProgress'
import type { Dataset, ModelAsset, Report, SourceAsset, TrainingTask } from '@/services/types'

const empty = {
  assets: [] as SourceAsset[],
  datasets: [] as Dataset[],
  training: [] as TrainingTask[],
  models: [] as ModelAsset[],
  reports: [] as Report[],
}

describe('buildCaseProgress', () => {
  it('marks all not_started when no resources', () => {
    const steps = buildCaseProgress(empty)
    expect(steps.every((s) => s.state === 'not_started')).toBe(true)
  })

  it('does not mark drawing/report done without real artifacts', () => {
    const steps = buildCaseProgress({
      ...empty,
      assets: [
        {
          id: 'a1',
          projectId: 'p',
          name: 'img',
          type: 'image',
          sizeBytes: 1,
          uploadProgress: 100,
          status: 'done',
          createdAt: '',
        },
      ],
      reports: [
        {
          id: 'r1',
          projectId: 'p',
          kind: 'record',
          templateId: 'record',
          name: '图',
          code: 'R',
          status: 'draft',
          fields: {},
          revision: 0,
          createdAt: '',
          updatedAt: '',
        },
      ],
    })
    expect(steps.find((s) => s.key === 'assets')?.state).toBe('done')
    expect(steps.find((s) => s.key === 'drawing')?.state).toBe('needs_work')
    expect(steps.find((s) => s.key === 'report')?.state).toBe('needs_work')
  })

  it('marks rebuild done when models exist even without completed training row', () => {
    const steps = buildCaseProgress({
      ...empty,
      models: [{ id: 'm1', projectId: 'p' } as ModelAsset],
    })
    expect(steps.find((s) => s.key === 'rebuild')?.state).toBe('done')
  })
})
