import { FIELD_LABELS, FIELDS_SCHEMA, requiredFieldKeys } from '@/domain/reportTemplates'
import type { ReportFieldsMap, ReportKind } from '@/services/types'

export const REPORT_FIELD_LABELS = FIELD_LABELS

export function fieldKeysForKind(kind: ReportKind) {
  return [...FIELDS_SCHEMA[kind]]
}

export function mergeAiFill(
  current: ReportFieldsMap,
  suggestions: Partial<ReportFieldsMap>,
  mode: 'blank' | 'overwrite',
): ReportFieldsMap {
  const next = { ...current }
  for (const [key, value] of Object.entries(suggestions)) {
    if (value === undefined || value === '') continue
    if (mode === 'blank' && current[key]?.trim()) continue
    next[key] = value
  }
  return next
}

export function incompleteFieldKeys(fields: ReportFieldsMap, kind: ReportKind): string[] {
  return requiredFieldKeys(kind).filter((k) => !fields[k]?.trim())
}