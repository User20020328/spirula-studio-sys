import type { WorkflowStepKey } from '@/services/types'

const STEP_KEYS: WorkflowStepKey[] = [
  'alarm',
  'confirm',
  'collect',
  'rebuild',
  'drawing',
  'sign',
  'close',
]

export function isWorkflowStepKey(v: string | null | undefined): v is WorkflowStepKey {
  return Boolean(v && (STEP_KEYS as string[]).includes(v))
}

/** Build accident quick-survey URL for a case context. */
export function buildQuickSurveyHref(opts: {
  projectId?: string | null
  alarmId?: string | null
  step?: WorkflowStepKey | null
}): string {
  const q = new URLSearchParams()
  if (opts.projectId) q.set('projectId', opts.projectId)
  if (opts.alarmId) q.set('alarmId', opts.alarmId)
  if (opts.step) q.set('step', opts.step)
  const s = q.toString()
  return s ? `/quick-survey?${s}` : '/quick-survey'
}

/**
 * Resolve return target from `from` query or projectId/step.
 * Only allows same-origin relative paths starting with `/`.
 */
export function resolveQuickSurveyReturn(input: {
  from?: string | null
  projectId?: string | null
  step?: string | null
  fallbackProjectId?: string | null
}): string {
  const from = input.from?.trim()
  if (from && from.startsWith('/') && !from.startsWith('//')) {
    if (from.startsWith('/quick-survey')) return from
    // Preserve explicit from to case detail etc. when not quick-survey
    if (from.startsWith('/projects/')) return from
  }

  const projectId = input.projectId || input.fallbackProjectId || null
  const step = isWorkflowStepKey(input.step) ? input.step : projectId ? 'collect' : 'alarm'
  if (projectId) return buildQuickSurveyHref({ projectId, step })
  return '/quick-survey'
}

export function sameAssetIdSet(a: string[] | undefined, b: string[] | undefined): boolean {
  const aa = [...(a ?? [])].sort()
  const bb = [...(b ?? [])].sort()
  if (aa.length !== bb.length) return false
  return aa.every((id, i) => id === bb[i])
}

export function summarizeAssetSelection(
  assets: { id: string; type: string }[],
  selectedIds: string[],
): { videoCount: number; imageCount: number; otherCount: number; label: string } {
  const set = new Set(selectedIds)
  let videoCount = 0
  let imageCount = 0
  let otherCount = 0
  for (const a of assets) {
    if (!set.has(a.id)) continue
    if (a.type === 'video') videoCount += 1
    else if (a.type === 'image') imageCount += 1
    else otherCount += 1
  }
  const parts: string[] = []
  if (videoCount) parts.push(`${videoCount} 个视频`)
  if (imageCount) parts.push(`${imageCount} 张图片`)
  if (otherCount) parts.push(`${otherCount} 项其他`)
  return {
    videoCount,
    imageCount,
    otherCount,
    label: parts.length ? parts.join('、') : '未选择资料',
  }
}
