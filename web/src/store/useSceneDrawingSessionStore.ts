import { create } from 'zustand'
import { applySceneOp, invertSceneOp, type SceneDrawingOp } from '@/domain/sceneDrawing/ops'
import type { SceneDrawingDocument } from '@/domain/sceneDrawing/types'
import type { SceneVec2 } from '@/domain/sceneDrawing/types'

export type SceneTool =
  | 'select'
  | 'pan'
  | 'dimension'
  | 'continuousDimension'
  | 'text'
  | 'callout'
  | 'arrow'
  | 'magnifier'
  | 'basemap'
  | 'calibrate'

interface HistoryEntry {
  op: SceneDrawingOp
  inverse: SceneDrawingOp
}

interface SceneDrawingSessionState {
  doc: SceneDrawingDocument | null
  dirty: boolean
  saving: 'idle' | 'saving' | 'success' | 'error'
  tool: SceneTool
  selectedIds: string[]
  pan: SceneVec2
  zoom: number
  showGuide: boolean
  undoStack: HistoryEntry[]
  redoStack: HistoryEntry[]
  load: (doc: SceneDrawingDocument) => void
  setTool: (t: SceneTool) => void
  setSelected: (ids: string[]) => void
  setView: (partial: Partial<Pick<SceneDrawingSessionState, 'pan' | 'zoom' | 'showGuide'>>) => void
  commit: (op: SceneDrawingOp) => void
  undo: () => void
  redo: () => void
  replaceDoc: (doc: SceneDrawingDocument, markDirty?: boolean) => void
  setSaving: (s: SceneDrawingSessionState['saving']) => void
  markClean: () => void
  reset: () => void
}

const initialView = {
  pan: { x: 40, y: 40 },
  zoom: 1,
  showGuide: true,
}

export const useSceneDrawingSessionStore = create<SceneDrawingSessionState>((set, get) => ({
  doc: null,
  dirty: false,
  saving: 'idle',
  tool: 'select',
  selectedIds: [],
  ...initialView,
  undoStack: [],
  redoStack: [],
  load: (doc) =>
    set({
      doc,
      dirty: false,
      saving: 'idle',
      selectedIds: [],
      undoStack: [],
      redoStack: [],
      tool: 'select',
      ...initialView,
    }),
  setTool: (tool) => set({ tool }),
  setSelected: (selectedIds) => set({ selectedIds }),
  setView: (partial) => set(partial),
  commit: (op) => {
    const { doc } = get()
    if (!doc) return
    const inverse = invertSceneOp(doc, op)
    const next = applySceneOp(doc, op)
    set({
      doc: next,
      dirty: true,
      undoStack: [...get().undoStack, { op, inverse }],
      redoStack: [],
    })
  },
  undo: () => {
    const { doc, undoStack } = get()
    if (!doc || !undoStack.length) return
    const entry = undoStack[undoStack.length - 1]
    set({
      doc: applySceneOp(doc, entry.inverse),
      dirty: true,
      undoStack: undoStack.slice(0, -1),
      redoStack: [...get().redoStack, entry],
    })
  },
  redo: () => {
    const { doc, redoStack } = get()
    if (!doc || !redoStack.length) return
    const entry = redoStack[redoStack.length - 1]
    set({
      doc: applySceneOp(doc, entry.op),
      dirty: true,
      redoStack: redoStack.slice(0, -1),
      undoStack: [...get().undoStack, entry],
    })
  },
  replaceDoc: (doc, markDirty = true) => set({ doc, dirty: markDirty }),
  setSaving: (saving) => set({ saving }),
  markClean: () => set({ dirty: false, saving: 'success' }),
  reset: () =>
    set({
      doc: null,
      dirty: false,
      saving: 'idle',
      tool: 'select',
      selectedIds: [],
      undoStack: [],
      redoStack: [],
      ...initialView,
    }),
}))
