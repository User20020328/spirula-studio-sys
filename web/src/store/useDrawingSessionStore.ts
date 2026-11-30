import { create } from 'zustand'
import { applyDrawingOp, invertDrawingOp, type DrawingOp } from '@/domain/drawing/ops'
import { migrateDrawingDocument } from '@/domain/drawing/migrateDrawingDocument'
import type { DrawingDocument, DrawingTool, LineDrawMode, LineStyleCode, Vec2 } from '@/domain/drawing/types'

interface HistoryEntry {
  op: DrawingOp
  inverse: DrawingOp
}

interface DrawingSessionState {
  doc: DrawingDocument | null
  dirty: boolean
  saving: 'idle' | 'saving' | 'success' | 'error'
  tool: DrawingTool
  selectedIds: string[]
  pan: Vec2
  zoom: number
  showGrid: boolean
  snap: boolean
  pendingSymbolId?: string
  /** 新绘直线/折线等对象的默认表 D.1 图线代号 */
  defaultLineStyleCode: LineStyleCode
  lineDrawMode: LineDrawMode
  activeLayerId: string
  undoStack: HistoryEntry[]
  redoStack: HistoryEntry[]
  load: (doc: DrawingDocument) => void
  setTool: (t: DrawingTool) => void
  setSelected: (ids: string[]) => void
  setView: (partial: Partial<Pick<DrawingSessionState, 'pan' | 'zoom' | 'showGrid' | 'snap'>>) => void
  setPendingSymbol: (id?: string) => void
  setDefaultLineStyleCode: (code: LineStyleCode) => void
  setLineDrawMode: (mode: LineDrawMode) => void
  setActiveLayerId: (id: string) => void
  commit: (op: DrawingOp) => void
  undo: () => void
  redo: () => void
  replaceDoc: (doc: DrawingDocument, markDirty?: boolean) => void
  setSaving: (s: DrawingSessionState['saving']) => void
  markClean: () => void
  reset: () => void
}

const initialView = {
  pan: { x: 40, y: 40 },
  zoom: 1,
  showGrid: true,
  snap: true,
}

export const useDrawingSessionStore = create<DrawingSessionState>((set, get) => ({
  doc: null,
  dirty: false,
  saving: 'idle',
  tool: 'select',
  selectedIds: [],
  ...initialView,
  defaultLineStyleCode: 'A',
  lineDrawMode: 'line',
  activeLayerId: 'layer-road',
  undoStack: [],
  redoStack: [],
  load: (doc) => {
    const migrated = migrateDrawingDocument(doc)
    set({
      doc: migrated,
      dirty: false,
      saving: 'idle',
      selectedIds: [],
      undoStack: [],
      redoStack: [],
      tool: 'select',
      pendingSymbolId: undefined,
      defaultLineStyleCode: 'A',
      lineDrawMode: 'line',
      activeLayerId: migrated.layers.find((l) => l.id === 'layer-road')?.id ?? migrated.layers[0]?.id ?? 'layer-road',
      ...initialView,
    })
  },
  setTool: (tool) => set({ tool }),
  setSelected: (selectedIds) => set({ selectedIds }),
  setView: (partial) => set(partial),
  setPendingSymbol: (pendingSymbolId) => set({ pendingSymbolId, tool: pendingSymbolId ? 'symbol' : get().tool }),
  setDefaultLineStyleCode: (defaultLineStyleCode) => set({ defaultLineStyleCode }),
  setLineDrawMode: (lineDrawMode) => set({ lineDrawMode }),
  setActiveLayerId: (activeLayerId) => set({ activeLayerId }),
  commit: (op) => {
    const { doc } = get()
    if (!doc) return
    const inverse = invertDrawingOp(doc, op)
    const next = applyDrawingOp(doc, op)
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
      doc: applyDrawingOp(doc, entry.inverse),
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
      doc: applyDrawingOp(doc, entry.op),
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
      pendingSymbolId: undefined,
      defaultLineStyleCode: 'A',
      lineDrawMode: 'line',
      activeLayerId: 'layer-road',
      ...initialView,
    }),
}))
