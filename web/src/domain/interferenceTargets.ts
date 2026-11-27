import type { InterferenceExcludeTarget } from '@/services/types'

export const INTERFERENCE_TARGET_OPTIONS: { value: InterferenceExcludeTarget; label: string; samHint: string }[] = [
  { value: 'person', label: '人', samHint: 'person' },
  { value: 'shadow', label: '人影', samHint: 'human shadow' },
  { value: 'hand', label: '手', samHint: 'hand' },
  { value: 'tree', label: '树', samHint: 'tree' },
]