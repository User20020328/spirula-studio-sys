import type { JobPhaseStatus } from '@/services/types'

const transitions: Record<JobPhaseStatus, JobPhaseStatus[]> = {
  pending: ['queued', 'cancelled'],
  queued: ['running', 'cancelled'],
  running: ['success', 'failed', 'cancelled'],
  success: [],
  failed: ['queued'],
  cancelled: [],
}

export function canTransitionJob(from: JobPhaseStatus, to: JobPhaseStatus) {
  return transitions[from]?.includes(to) ?? false
}