import type { EditDocumentState } from '@/domain/workbench/editOps'

export function isEditableIndex(i: number, doc: EditDocumentState) {
  return !doc.deleted[i]
}

export function editableIndices(doc: EditDocumentState): number[] {
  const out: number[] = []
  for (let i = 0; i < doc.pointCount; i++) if (isEditableIndex(i, doc)) out.push(i)
  return out
}