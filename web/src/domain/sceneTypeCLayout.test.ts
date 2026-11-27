import { describe, expect, it } from 'vitest'
import {
  CAPABILITY_MATRIX,
  TYPE_C_GRAPHIC_AREA,
  TYPE_C_PAGE,
  TYPE_C_BANDS,
  SCENE_DIAGRAM_TITLES,
} from './sceneTypeCLayout'

describe('sceneTypeCLayout', () => {
  it('VERIFIED paper and graphic area from GA/T 49 excerpt', () => {
    expect(TYPE_C_PAGE.widthMm).toBe(297)
    expect(TYPE_C_PAGE.heightMm).toBe(210)
    expect(TYPE_C_PAGE.marginTopMm).toBe(25)
    expect(TYPE_C_PAGE.marginLeftMm).toBe(20)
    expect(TYPE_C_GRAPHIC_AREA.widthMm).toBe(257)
    expect(TYPE_C_GRAPHIC_AREA.heightMm).toBe(170)
    expect(TYPE_C_PAGE.widthMm - TYPE_C_PAGE.marginLeftMm - TYPE_C_PAGE.marginRightMm).toBe(257)
    expect(TYPE_C_PAGE.heightMm - TYPE_C_PAGE.marginTopMm - TYPE_C_PAGE.marginBottomMm).toBe(170)
  })

  it('bands sum to graphic height', () => {
    const sum = TYPE_C_BANDS.titleHeightMm + TYPE_C_BANDS.frameHeightMm + TYPE_C_BANDS.signatureHeightMm
    expect(sum).toBeCloseTo(170, 5)
  })

  it('C/D titles differ', () => {
    expect(SCENE_DIAGRAM_TITLES.real_scene).toContain('实景记录图')
    expect(SCENE_DIAGRAM_TITLES.overhead).toContain('俯瞰')
  })

  it('capability matrix marks stitch and gat41 unimplemented', () => {
    const stitch = CAPABILITY_MATRIX.find((c) => c.id === 'stitch')
    const gat41 = CAPABILITY_MATRIX.find((c) => c.id === 'gat41_error')
    expect(stitch?.implemented).toBe(false)
    expect(gat41?.implemented).toBe(false)
    expect(CAPABILITY_MATRIX.some((c) => c.id === 'type_c_paper' && c.implemented)).toBe(true)
  })
})
