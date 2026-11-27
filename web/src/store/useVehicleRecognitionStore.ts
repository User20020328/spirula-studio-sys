import { create } from 'zustand'
import type { VehicleRecognitionBatch, VehicleRecord, Vec3 } from '@/services/types'
import { useEditSessionStore } from '@/store/useEditSessionStore'

type JobStatus = 'idle' | 'running' | 'failed'

interface VehicleEditOp {
  recordId: string
  field: keyof Pick<VehicleRecord, 'vehicleType' | 'color' | 'plateText'>
  before: string
  after: string
}

interface VehicleState {
  batch: VehicleRecognitionBatch | null
  records: VehicleRecord[]
  job: JobStatus
  jobError?: string
  capturePreviewUrl: string | null
  frozenCamera: string | null
  labelsVisible: boolean
  editOps: VehicleEditOp[]
  editOpIndex: number
  setBatch: (batch: VehicleRecognitionBatch | null, records: VehicleRecord[], previewUrl?: string | null) => void
  setJob: (job: JobStatus, error?: string) => void
  setLabelsVisible: (v: boolean) => void
  markAnchorsStale: () => void
  markBatchStaleIfToken: (token: string) => void
  updateRecord: (id: string, patch: Partial<VehicleRecord>, trackUndo?: boolean) => void
  removeRecord: (id: string) => void
  clearRecords: () => void
  undoEdit: () => void
  canRecognize: () => boolean
  rememberFrozenCamera: (snap: string) => void
}

export const useVehicleRecognitionStore = create<VehicleState>((set, get) => ({
  batch: null,
  records: [],
  job: 'idle',
  capturePreviewUrl: null,
  frozenCamera: null,
  labelsVisible: true,
  editOps: [],
  editOpIndex: -1,
  setBatch: (batch, records, capturePreviewUrl = null) =>
    set({ batch, records, capturePreviewUrl, frozenCamera: batch?.cameraSnapshot ?? null, job: 'idle' }),
  setJob: (job, jobError) => set({ job, jobError }),
  setLabelsVisible: (labelsVisible) => set({ labelsVisible }),
  markAnchorsStale: () =>
    set((s) => ({
      records: s.records.map((r) =>
        r.anchorStatus === 'anchored' ? { ...r, anchorStatus: 'stale' as const, needsReview: true } : r,
      ),
      batch: s.batch ? { ...s.batch, stale: true } : null,
    })),
  markBatchStaleIfToken: (token) => {
    const { batch } = get()
    if (batch && batch.stateToken !== token) {
      set({ batch: { ...batch, stale: true }, records: get().records.map((r) => ({ ...r, needsReview: true })) })
    }
  },
  updateRecord: (id, patch, trackUndo = true) =>
    set((s) => {
      const records = s.records.map((r) => {
        if (r.id !== id) return r
        const next = { ...r, ...patch, updatedAt: new Date().toISOString(), needsReview: true }
        return next
      })
      let editOps = s.editOps
      let editOpIndex = s.editOpIndex
      if (trackUndo) {
        const r = s.records.find((x) => x.id === id)
        if (r) {
          const fields = ['vehicleType', 'color', 'plateText'] as const
          for (const field of fields) {
            if (patch[field] != null && patch[field] !== r[field]) {
              const op: VehicleEditOp = { recordId: id, field, before: r[field], after: String(patch[field]) }
              editOps = editOps.slice(0, editOpIndex + 1)
              editOps.push(op)
              editOpIndex = editOps.length - 1
            }
          }
        }
      }
      return { records, editOps, editOpIndex }
    }),
  removeRecord: (id) => set((s) => ({ records: s.records.filter((r) => r.id !== id) })),
  clearRecords: () => set({ records: [], batch: null, capturePreviewUrl: null }),
  undoEdit: () => {
    const { editOps, editOpIndex, records } = get()
    if (editOpIndex < 0) return
    const op = editOps[editOpIndex]
    set({
      records: records.map((r) => (r.id === op.recordId ? { ...r, [op.field]: op.before } : r)),
      editOpIndex: editOpIndex - 1,
    })
  },
  canRecognize: () => !useEditSessionStore.getState().hasActivePreview(),
  rememberFrozenCamera: (snap) => set({ frozenCamera: snap }),
}))

export function vehicleLabelAt(r: VehicleRecord): Vec3 | null {
  if (r.anchorStatus !== 'anchored' || !r.anchor) return null
  return r.anchor
}