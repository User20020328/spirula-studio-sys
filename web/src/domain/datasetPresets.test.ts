import { describe, expect, it } from 'vitest'
import { estimateSubmissionSummary, resolveExecutionConfig } from '@/domain/datasetPresets'
import type { DatasetUserConfig, SourceAsset } from '@/services/types'

const assets: SourceAsset[] = [
  {
    id: 'a1',
    projectId: 'p1',
    name: 'clip.mp4',
    type: 'video',
    sizeBytes: 1e7,
    durationSec: 60,
    uploadProgress: 100,
    status: 'done',
    createdAt: '',
  },
]

const baseConfig: DatasetUserConfig = {
  projectId: 'p1',
  name: '测试集',
  sourceAssetIds: ['a1'],
  captureType: 'auto',
  processingPreset: 'standard',
  interference: 'none',
}

describe('datasetPresets', () => {
  it('maps standard preset deterministically', () => {
    const exec = resolveExecutionConfig(baseConfig, assets)
    expect(exec.maxImages).toBe(360)
    expect(exec.frameIntervalSec).toBe(0.5)
  })

  it('estimates keep images without randomness', () => {
    const exec = resolveExecutionConfig(baseConfig, assets)
    const s1 = estimateSubmissionSummary(baseConfig, assets, exec)
    const s2 = estimateSubmissionSummary(baseConfig, assets, exec)
    expect(s1.estimatedKeepImages).toBe(s2.estimatedKeepImages)
    expect(s1.estimatedKeepImages).toBeGreaterThan(0)
  })
})