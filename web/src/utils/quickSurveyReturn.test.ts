import { describe, expect, it } from 'vitest'
import {
  buildQuickSurveyHref,
  resolveQuickSurveyReturn,
  sameAssetIdSet,
  summarizeAssetSelection,
} from '@/utils/quickSurveyReturn'

describe('quickSurveyReturn', () => {
  it('builds href with project and step', () => {
    expect(buildQuickSurveyHref({ projectId: 'p1', step: 'rebuild' })).toBe(
      '/quick-survey?projectId=p1&step=rebuild',
    )
  })

  it('resolves from quick-survey URL', () => {
    expect(
      resolveQuickSurveyReturn({
        from: '/quick-survey?projectId=p1&step=drawing',
      }),
    ).toBe('/quick-survey?projectId=p1&step=drawing')
  })

  it('falls back to projectId+step', () => {
    expect(resolveQuickSurveyReturn({ projectId: 'p2', step: 'sign' })).toBe(
      '/quick-survey?projectId=p2&step=sign',
    )
  })

  it('rejects protocol-relative from', () => {
    expect(resolveQuickSurveyReturn({ from: '//evil.example', projectId: 'p1' })).toBe(
      '/quick-survey?projectId=p1&step=collect',
    )
  })

  it('matches asset id sets regardless of order', () => {
    expect(sameAssetIdSet(['a', 'b'], ['b', 'a'])).toBe(true)
    expect(sameAssetIdSet(['a'], ['a', 'b'])).toBe(false)
  })

  it('summarizes selection', () => {
    const s = summarizeAssetSelection(
      [
        { id: '1', type: 'video' },
        { id: '2', type: 'image' },
        { id: '3', type: 'image' },
      ],
      ['1', '3'],
    )
    expect(s.videoCount).toBe(1)
    expect(s.imageCount).toBe(1)
    expect(s.label).toContain('视频')
  })
})
