import { describe, expect, it } from 'vitest'
import { canTransitionJob } from './jobStatus'

describe('canTransitionJob', () => {
  it('allows queued to running', () => {
    expect(canTransitionJob('queued', 'running')).toBe(true)
  })
  it('disallows success to running', () => {
    expect(canTransitionJob('success', 'running')).toBe(false)
  })
})