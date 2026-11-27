import { describe, expect, it } from 'vitest'
import { buildExportFileName } from './exportReportSheetRaster'

describe('exportReportSheetRaster helpers', () => {
  it('builds jpeg/png names with kind and draft marker', () => {
    const jpg = buildExportFileName({
      projectCode: 'A001',
      reportKind: 'scene',
      sceneDiagramKind: 'overhead',
      format: 'jpeg',
      draft: true,
    })
    expect(jpg.endsWith('.jpg')).toBe(true)
    expect(jpg).toContain('scene')
    expect(jpg).toContain('overhead')
    expect(jpg).toContain('draft')

    const png = buildExportFileName({
      projectCode: 'A001',
      reportKind: 'scene',
      format: 'png',
      draft: false,
    })
    expect(png.endsWith('.png')).toBe(true)
    expect(png).toContain('export')
  })
})
