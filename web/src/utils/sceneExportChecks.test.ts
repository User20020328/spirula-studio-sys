import { describe, expect, it } from 'vitest'
import { runSceneExportChecks } from './sceneExportChecks'
import type { Report } from '@/services/types'
import { createEmptySceneDrawing } from '@/domain/sceneDrawing/types'

function baseReport(partial: Partial<Report> = {}): Report {
  return {
    id: 'r1',
    projectId: 'p1',
    kind: 'scene',
    templateId: 'scene',
    name: '实景',
    code: 'S1',
    status: 'draft',
    revision: 1,
    fields: {
      place: '某路',
      date: '2024-01-01',
      surveyor: '张三',
      north: '上北下南',
      sceneDiagramKind: 'real_scene',
    },
    createdAt: '',
    updatedAt: '',
    ...partial,
  }
}

describe('runSceneExportChecks', () => {
  it('errors without main image', () => {
    const r = runSceneExportChecks(baseReport())
    expect(r.errors.some((e) => e.code === 'no_main_image')).toBe(true)
  })

  it('warns overhead without height', () => {
    const r = runSceneExportChecks(
      baseReport({
        mainImageAssetId: 'img',
        fields: {
          place: 'x',
          date: 'y',
          surveyor: 'z',
          north: 'n',
          sceneDiagramKind: 'overhead',
        },
      }),
    )
    expect(r.warnings.some((w) => w.code === 'no_capture_height')).toBe(true)
  })

  it('infos about unimplemented stitch', () => {
    const doc = createEmptySceneDrawing('r1', 'd1')
    const r = runSceneExportChecks(baseReport({ mainImageAssetId: 'img' }), doc)
    expect(r.infos.some((i) => i.code === 'no_stitch')).toBe(true)
  })
})
