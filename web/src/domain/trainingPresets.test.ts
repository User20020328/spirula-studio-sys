import { describe, expect, it } from 'vitest'
import {
  qualityMacroValues,
  resolveTrainingConfig,
  suggestTrainingAlgorithm,
  type TrainingUserConfig,
} from '@/domain/trainingPresets'
import type { TrainingDatasetHint } from '@/domain/trainingPresets'

describe('trainingPresets', () => {
  it('maps speed presets to client quality macro iterations and cap', () => {
    expect(qualityMacroValues('low')).toEqual({ num_iterations: 15_000, cap_max: 200_000 })
    expect(qualityMacroValues('medium')).toEqual({ num_iterations: 30_000, cap_max: 1_000_000 })
    expect(qualityMacroValues('high')).toEqual({ num_iterations: 50_000, cap_max: 3_000_000 })
  })

  it('keeps algorithm independent from speed preset', () => {
    const user: TrainingUserConfig = { speedPreset: 'fast', algorithm: 'mip' }
    const snap = resolveTrainingConfig(user)
    expect(snap.quality).toBe('low')
    expect(snap.primitive).toBe('mip')
    expect(snap.num_iterations).toBe(15_000)
  })

  it('marks customized when overriding iterations', () => {
    const user: TrainingUserConfig = { speedPreset: 'balanced', algorithm: '3dgs', numIterations: 25_000 }
    const snap = resolveTrainingConfig(user)
    expect(snap.configCustomized).toBe(true)
    expect(snap.touchedFields).toContain('num_iterations')
  })

  it('suggests 3dgut for fisheye profile', () => {
    const ds: TrainingDatasetHint = { executionConfig: { captureProfile: 'fisheye' } }
    expect(suggestTrainingAlgorithm(ds).algorithm).toBe('3dgut')
  })

  it('defaults to 3dgs for general datasets', () => {
    expect(suggestTrainingAlgorithm(null).algorithm).toBe('3dgs')
  })
})