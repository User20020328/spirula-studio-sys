export type CombineMode = 'replace' | 'add' | 'subtract' | 'intersect'

export interface Placement {
  tx: number
  ty: number
  tz: number
  rx: number
  ry: number
  rz: number
  scale: number
}

export const defaultPlacement = (): Placement => ({
  tx: 0,
  ty: 0,
  tz: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  scale: 1,
})

export type EditOp =
  | { type: 'setVisibility'; hidden: Uint8Array; label: string }
  | { type: 'restoreVisibility'; hidden: Uint8Array; label: string }
  | { type: 'deleteIndices'; deleted: Uint8Array; label: string }
  | { type: 'placement'; before: Placement; after: Placement; label: string }

export type ActivePreviewKind = 'height' | 'radius' | 'floaters' | null

export interface EditDocumentState {
  pointCount: number
  hidden: Uint8Array
  deleted: Uint8Array
  selection: Uint8Array
  placement: Placement
}

export function createEditDocument(pointCount: number): EditDocumentState {
  return {
    pointCount,
    hidden: new Uint8Array(pointCount),
    deleted: new Uint8Array(pointCount),
    selection: new Uint8Array(pointCount),
    placement: defaultPlacement(),
  }
}

export function applyCombine(
  selection: Uint8Array,
  indices: number[],
  mode: CombineMode,
): Uint8Array {
  const next = new Uint8Array(selection.length)
  if (mode === 'replace') {
    indices.forEach((i) => {
      next[i] = 1
    })
    return next
  }
  for (let i = 0; i < selection.length; i++) next[i] = selection[i]
  if (mode === 'add') indices.forEach((i) => {
    next[i] = 1
  })
  else if (mode === 'subtract') indices.forEach((i) => {
    next[i] = 0
  })
  else if (mode === 'intersect') {
    const set = new Set(indices)
    for (let i = 0; i < next.length; i++) next[i] = set.has(i) && selection[i] ? 1 : 0
  }
  return next
}

export function selectedCount(selection: Uint8Array) {
  let n = 0
  for (let i = 0; i < selection.length; i++) if (selection[i]) n++
  return n
}

export function applyOp(state: EditDocumentState, op: EditOp): EditDocumentState {
  if (op.type === 'setVisibility') {
    const hidden = new Uint8Array(state.hidden)
    for (let i = 0; i < hidden.length; i++) {
      if (op.hidden[i]) hidden[i] = 1
    }
    return { ...state, hidden }
  }
  if (op.type === 'restoreVisibility') {
    const hidden = new Uint8Array(state.hidden)
    for (let i = 0; i < hidden.length; i++) {
      if (op.hidden[i]) hidden[i] = 0
    }
    return { ...state, hidden }
  }
  if (op.type === 'deleteIndices') {
    const deleted = new Uint8Array(state.deleted)
    for (let i = 0; i < deleted.length; i++) {
      if (op.deleted[i]) deleted[i] = 1
    }
    return { ...state, deleted }
  }
  if (op.type === 'placement') return { ...state, placement: { ...op.after } }
  return state
}

export function undoOp(state: EditDocumentState, op: EditOp): EditDocumentState {
  if (op.type === 'setVisibility') {
    const hidden = new Uint8Array(state.hidden)
    for (let i = 0; i < hidden.length; i++) {
      if (op.hidden[i]) hidden[i] = 0
    }
    return { ...state, hidden }
  }
  if (op.type === 'restoreVisibility') {
    const hidden = new Uint8Array(state.hidden)
    for (let i = 0; i < hidden.length; i++) {
      if (op.hidden[i]) hidden[i] = 1
    }
    return { ...state, hidden }
  }
  if (op.type === 'deleteIndices') {
    const deleted = new Uint8Array(state.deleted)
    for (let i = 0; i < deleted.length; i++) {
      if (op.deleted[i]) deleted[i] = 0
    }
    return { ...state, deleted }
  }
  if (op.type === 'placement') return { ...state, placement: { ...op.before } }
  return state
}