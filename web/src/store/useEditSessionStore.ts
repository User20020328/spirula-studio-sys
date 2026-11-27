import { create } from 'zustand'
import type { HeightCutParams } from '@/domain/workbench/crop/heightCut'
import { computeHeightDeleteMask, countMask } from '@/domain/workbench/crop/heightCut'
import type { RadiusClipParams } from '@/domain/workbench/crop/radiusClip'
import { computeRadiusDeleteMask } from '@/domain/workbench/crop/radiusClip'
import {
  applyCombine,
  applyOp,
  createEditDocument,
  defaultPlacement,
  selectedCount,
  undoOp,
  type ActivePreviewKind,
  type CombineMode,
  type EditDocumentState,
  type EditOp,
  type Placement,
} from '@/domain/workbench/editOps'
import type { DemoPoint } from '@/domain/workbench/demoSplatDocument'
import type { SelectSubTool } from '@/domain/workbench/selection/selectionModes'
import type { ScreenPoint } from '@/domain/workbench/selection/screenSelect'
import { useWorkbenchSessionStore } from '@/store/useWorkbenchSessionStore'
import { useVehicleRecognitionStore } from '@/store/useVehicleRecognitionStore'

function markAllStale() {
  useWorkbenchSessionStore.getState().markMeasurementsStale()
  useVehicleRecognitionStore.getState().markAnchorsStale()
}

interface EditSessionState {
  doc: EditDocumentState | null
  ops: EditOp[]
  opIndex: number
  combineMode: CombineMode
  pickVisibleOnly: boolean
  selectSubTool: SelectSubTool
  brushRadius: number
  polygonDraft: ScreenPoint[]
  lassoDraft: ScreenPoint[]
  activePreview: ActivePreviewKind
  previewDeleteMask: Uint8Array | null
  heightCutParams: HeightCutParams
  radiusClipParams: RadiusClipParams
  floaterCandidate: Uint8Array | null
  pickRadiusCenter: boolean
  init: (pointCount: number) => void
  reset: () => void
  setCombineMode: (m: CombineMode) => void
  setPickVisibleOnly: (v: boolean) => void
  setSelectSubTool: (t: SelectSubTool) => void
  setBrushRadius: (r: number) => void
  setPolygonDraft: (p: ScreenPoint[]) => void
  setLassoDraft: (p: ScreenPoint[]) => void
  cancelGesture: () => void
  setSelection: (selection: Uint8Array) => void
  selectIndices: (indices: number[], mode?: CombineMode) => void
  selectAll: () => void
  invertSelection: () => void
  clearSelection: () => void
  pushOp: (op: EditOp) => void
  applyDeleteMask: (mask: Uint8Array, label: string) => void
  undo: () => void
  redo: () => void
  hideSelected: () => void
  showAll: () => void
  restoreDisplay: () => void
  isolateSelected: () => void
  confirmDeleteSelected: () => number
  confirmKeepOnlySelected: () => number
  setPlacement: (p: Placement) => void
  clearPreview: () => void
  setHeightCutParams: (p: Partial<HeightCutParams>) => void
  previewHeightCut: (points: DemoPoint[]) => number
  applyHeightCutPreview: (points: DemoPoint[]) => void
  setRadiusClipParams: (p: Partial<RadiusClipParams>) => void
  previewRadiusClip: (points: DemoPoint[]) => number
  applyRadiusClipPreview: () => void
  setFloaterCandidate: (mask: Uint8Array | null) => void
  applyFloaterCandidateToSelection: () => void
  setPickRadiusCenter: (v: boolean) => void
  hasActivePreview: () => boolean
  isDirty: () => boolean
  markGeometryEdited: () => void
  getStateToken: () => string
}

const defaultHeight: HeightCutParams = {
  axis: '+Y',
  base: 0,
  mode: 'below',
  lower: 0.2,
  upper: 0.8,
  scope: 'whole',
}

const defaultRadius: RadiusClipParams = {
  shape: 'sphere',
  center: { x: 0, y: 0.3, z: 0 },
  radius: 1.2,
  keep: 'outside',
  axis: '+Y',
  scope: 'whole',
}

export const useEditSessionStore = create<EditSessionState>((set, get) => ({
  doc: null,
  ops: [],
  opIndex: -1,
  combineMode: 'replace',
  pickVisibleOnly: true,
  selectSubTool: 'point',
  brushRadius: 28,
  polygonDraft: [],
  lassoDraft: [],
  activePreview: null,
  previewDeleteMask: null,
  heightCutParams: defaultHeight,
  radiusClipParams: defaultRadius,
  floaterCandidate: null,
  pickRadiusCenter: false,
  init: (pointCount) =>
    set({
      doc: createEditDocument(pointCount),
      ops: [],
      opIndex: -1,
      activePreview: null,
      previewDeleteMask: null,
      floaterCandidate: null,
      polygonDraft: [],
      lassoDraft: [],
    }),
  reset: () =>
    set({
      doc: null,
      ops: [],
      opIndex: -1,
      activePreview: null,
      previewDeleteMask: null,
    }),
  setCombineMode: (combineMode) => set({ combineMode }),
  setPickVisibleOnly: (pickVisibleOnly) => set({ pickVisibleOnly }),
  setSelectSubTool: (selectSubTool) => set({ selectSubTool }),
  setBrushRadius: (brushRadius) => set({ brushRadius }),
  setPolygonDraft: (polygonDraft) => set({ polygonDraft }),
  setLassoDraft: (lassoDraft) => set({ lassoDraft }),
  cancelGesture: () => set({ polygonDraft: [], lassoDraft: [], pickRadiusCenter: false }),
  setSelection: (selection) =>
    set((s) => (s.doc ? { doc: { ...s.doc, selection: new Uint8Array(selection) } } : {})),
  selectIndices: (indices, mode) => {
    const { doc, combineMode } = get()
    if (!doc) return
    const editable = indices.filter((i) => !doc.deleted[i])
    const next = applyCombine(doc.selection, editable, mode ?? combineMode)
    set({ doc: { ...doc, selection: next } })
  },
  selectAll: () => {
    const { doc } = get()
    if (!doc) return
    const sel = new Uint8Array(doc.pointCount)
    for (let i = 0; i < doc.pointCount; i++) if (!doc.deleted[i]) sel[i] = 1
    set({ doc: { ...doc, selection: sel } })
  },
  invertSelection: () => {
    const { doc } = get()
    if (!doc) return
    const sel = new Uint8Array(doc.pointCount)
    for (let i = 0; i < doc.pointCount; i++) {
      if (doc.deleted[i]) sel[i] = 0
      else sel[i] = doc.selection[i] ? 0 : 1
    }
    set({ doc: { ...doc, selection: sel } })
  },
  clearSelection: () => {
    const { doc } = get()
    if (!doc) return
    set({ doc: { ...doc, selection: new Uint8Array(doc.pointCount) } })
  },
  pushOp: (op) =>
    set((s) => {
      if (!s.doc) return {}
      const trimmed = s.ops.slice(0, s.opIndex + 1)
      const nextOps = [...trimmed, op]
      const doc = applyOp(s.doc, op)
      return { ops: nextOps, opIndex: nextOps.length - 1, doc }
    }),
  applyDeleteMask: (mask, label) => {
    get().pushOp({ type: 'deleteIndices', deleted: mask, label })
    get().clearPreview()
    markAllStale()
  },
  undo: () =>
    set((s) => {
      if (!s.doc || s.opIndex < 0) return {}
      const op = s.ops[s.opIndex]
      const doc = undoOp(s.doc, op)
      return { doc, opIndex: s.opIndex - 1 }
    }),
  redo: () =>
    set((s) => {
      if (!s.doc || s.opIndex >= s.ops.length - 1) return {}
      const op = s.ops[s.opIndex + 1]
      const doc = applyOp(s.doc, op)
      return { doc, opIndex: s.opIndex + 1 }
    }),
  hideSelected: () => {
    const { doc } = get()
    if (!doc) return
    const hidden = new Uint8Array(doc.pointCount)
    for (let i = 0; i < doc.pointCount; i++) if (doc.selection[i]) hidden[i] = 1
    get().pushOp({ type: 'setVisibility', hidden, label: '隐藏选中' })
  },
  showAll: () => {
    const { doc } = get()
    if (!doc) return
    set((s) => (s.doc ? { doc: { ...s.doc, hidden: new Uint8Array(doc.pointCount) } } : {}))
  },
  restoreDisplay: () => {
    const { doc } = get()
    if (!doc) return
    const hidden = new Uint8Array(doc.pointCount)
    for (let i = 0; i < doc.pointCount; i++) if (doc.hidden[i]) hidden[i] = 1
    if (hidden.some((v) => v)) get().pushOp({ type: 'restoreVisibility', hidden, label: '恢复显示' })
    set((s) => (s.doc ? { doc: { ...s.doc, hidden: new Uint8Array(doc.pointCount) } } : {}))
  },
  isolateSelected: () => {
    const { doc } = get()
    if (!doc) return
    const hidden = new Uint8Array(doc.pointCount)
    for (let i = 0; i < doc.pointCount; i++) if (!doc.selection[i] && !doc.deleted[i]) hidden[i] = 1
    get().pushOp({ type: 'setVisibility', hidden, label: '隔离选中' })
  },
  confirmDeleteSelected: () => {
    const { doc } = get()
    if (!doc) return 0
    const deleted = new Uint8Array(doc.pointCount)
    for (let i = 0; i < doc.pointCount; i++) if (doc.selection[i]) deleted[i] = 1
    const n = countMask(deleted)
    if (n > 0) get().applyDeleteMask(deleted, `删除选中 (${n})`)
    return n
  },
  confirmKeepOnlySelected: () => {
    const { doc } = get()
    if (!doc) return 0
    const deleted = new Uint8Array(doc.pointCount)
    for (let i = 0; i < doc.pointCount; i++) {
      if (!doc.deleted[i] && !doc.selection[i]) deleted[i] = 1
    }
    const n = countMask(deleted)
    if (n > 0) get().applyDeleteMask(deleted, `仅保留选中 (删 ${n})`)
    return n
  },
  setPlacement: (after) => {
    const { doc } = get()
    if (!doc) return
    const before = { ...doc.placement }
    get().pushOp({ type: 'placement', before, after: { ...after }, label: '模型变换' })
    markAllStale()
  },
  clearPreview: () => set({ activePreview: null, previewDeleteMask: null }),
  setHeightCutParams: (p) => set((s) => ({ heightCutParams: { ...s.heightCutParams, ...p } })),
  previewHeightCut: (points) => {
    const { doc, heightCutParams } = get()
    if (!doc) return 0
    const mask = computeHeightDeleteMask(points, heightCutParams, doc.selection, doc.deleted)
    set({ activePreview: 'height', previewDeleteMask: mask })
    return countMask(mask)
  },
  applyHeightCutPreview: (points) => {
    const { previewDeleteMask } = get()
    if (!previewDeleteMask) return
    const n = countMask(previewDeleteMask)
    get().applyDeleteMask(previewDeleteMask, `高度裁切 (删 ${n})`)
    void points
  },
  setRadiusClipParams: (p) => set((s) => ({ radiusClipParams: { ...s.radiusClipParams, ...p } })),
  previewRadiusClip: (points) => {
    const { doc, radiusClipParams } = get()
    if (!doc) return 0
    const scopeSelection = radiusClipParams.scope === 'selection' ? doc.selection : undefined
    const mask = computeRadiusDeleteMask(points, radiusClipParams, scopeSelection, doc.deleted)
    set({ activePreview: 'radius', previewDeleteMask: mask })
    return countMask(mask)
  },
  applyRadiusClipPreview: () => {
    const { previewDeleteMask } = get()
    if (!previewDeleteMask) return
    const n = countMask(previewDeleteMask)
    get().applyDeleteMask(previewDeleteMask, `半径裁切 (删 ${n})`)
  },
  setFloaterCandidate: (mask) =>
    set({ floaterCandidate: mask, activePreview: mask ? 'floaters' : null, previewDeleteMask: mask }),
  applyFloaterCandidateToSelection: () => {
    const { floaterCandidate, doc } = get()
    if (!floaterCandidate || !doc) return
    set({ doc: { ...doc, selection: new Uint8Array(floaterCandidate) } })
  },
  setPickRadiusCenter: (pickRadiusCenter) => set({ pickRadiusCenter }),
  hasActivePreview: () => {
    const s = get()
    return s.activePreview != null || s.previewDeleteMask != null
  },
  isDirty: () => {
    const { opIndex, doc, hasActivePreview } = get()
    if (hasActivePreview()) return true
    if (!doc) return false
    const base = defaultPlacement()
    const placementChanged =
      doc.placement.tx !== base.tx ||
      doc.placement.ty !== base.ty ||
      doc.placement.tz !== base.tz ||
      doc.placement.scale !== base.scale
    return opIndex >= 0 || placementChanged
  },
  markGeometryEdited: () => markAllStale(),
  getStateToken: () => {
    const { opIndex, activePreview } = get()
    return `${opIndex}:${activePreview ?? 'none'}`
  },
}))

export function editSelectionCount() {
  const doc = useEditSessionStore.getState().doc
  if (!doc) return 0
  return selectedCount(doc.selection)
}

export function previewDeleteCount() {
  const mask = useEditSessionStore.getState().previewDeleteMask
  if (!mask) return 0
  return countMask(mask)
}