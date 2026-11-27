import { create } from 'zustand'
import type { Annotation, Measurement, Vec3 } from '@/services/types'
import { newId } from '@/services/mock/mockDb'
import { distance3, scaleDistance } from '@/utils/measurement'

interface Calibration {
  pointA: Vec3
  pointB: Vec3
  realDistance: number
  unit: string
  sceneDistance: number
  scope: 'session'
}

interface HistoryEntry {
  kind: 'meas' | 'anno'
  id: string
}

interface WorkbenchSessionState {
  modelId: string | null
  calibration: Calibration | null
  calibrationPoints: Vec3[]
  measurePending: Vec3[]
  measurements: Measurement[]
  annotations: Annotation[]
  history: HistoryEntry[]
  historyIndex: number
  setModelId: (id: string | null) => void
  setCalibration: (c: Calibration | null) => void
  setCalibrationPoints: (pts: Vec3[]) => void
  setMeasurePending: (pts: Vec3[]) => void
  applyCalibrationFromPoints: (realDistance: number, unit: string) => boolean
  addMeasurement: (m: Omit<Measurement, 'id' | 'createdAt'>) => void
  addAnnotation: (a: Omit<Annotation, 'id' | 'createdAt'>) => void
  removeMeasurement: (id: string) => void
  removeAnnotation: (id: string) => void
  clearMeasurements: () => void
  clearAnnotations: () => void
  markMeasurementsStale: () => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
}

function pushHistory(history: HistoryEntry[], index: number, entry: HistoryEntry) {
  const base = history.slice(0, index + 1)
  base.push(entry)
  return { history: base, historyIndex: base.length - 1 }
}

export const useWorkbenchSessionStore = create<WorkbenchSessionState>((set, get) => ({
  modelId: null,
  calibration: null,
  calibrationPoints: [],
  measurePending: [],
  measurements: [],
  annotations: [],
  history: [],
  historyIndex: -1,
  setModelId: (id) => set({ modelId: id }),
  setCalibration: (c) => set({ calibration: c }),
  setCalibrationPoints: (pts) => set({ calibrationPoints: pts }),
  setMeasurePending: (pts) => set({ measurePending: pts }),
  applyCalibrationFromPoints: (realDistance, unit) => {
    const pts = get().calibrationPoints
    if (pts.length < 2) return false
    set({
      calibration: {
        pointA: pts[0],
        pointB: pts[1],
        realDistance,
        unit,
        sceneDistance: distance3(pts[0], pts[1]),
        scope: 'session',
      },
    })
    return true
  },
  addMeasurement: (m) =>
    set((s) => {
      const id = newId('meas')
      const hist = pushHistory(s.history, s.historyIndex, { kind: 'meas', id })
      return {
        measurements: [...s.measurements, { ...m, id, createdAt: new Date().toISOString() }],
        ...hist,
      }
    }),
  addAnnotation: (a) =>
    set((s) => {
      const id = newId('anno')
      const hist = pushHistory(s.history, s.historyIndex, { kind: 'anno', id })
      return {
        annotations: [
          ...s.annotations,
          { ...a, id, createdAt: new Date().toISOString(), color: a.color ?? '#3185FF', visible: a.visible ?? true },
        ],
        ...hist,
      }
    }),
  removeMeasurement: (id) =>
    set((s) => ({
      measurements: s.measurements.filter((m) => m.id !== id),
    })),
  removeAnnotation: (id) =>
    set((s) => ({
      annotations: s.annotations.filter((a) => a.id !== id),
    })),
  clearMeasurements: () => set({ measurements: [] }),
  clearAnnotations: () => set({ annotations: [] }),
  markMeasurementsStale: () =>
    set((s) => ({
      measurements: s.measurements.map((m) => ({ ...m, needsReview: true, calibrated: m.calibrated ? false : m.calibrated })),
    })),
  undo: () => {
    const { history, historyIndex, measurements, annotations } = get()
    if (historyIndex < 0) return
    const entry = history[historyIndex]
    if (entry.kind === 'meas') {
      set({
        measurements: measurements.filter((m) => m.id !== entry.id),
        historyIndex: historyIndex - 1,
      })
    } else {
      set({
        annotations: annotations.filter((a) => a.id !== entry.id),
        historyIndex: historyIndex - 1,
      })
    }
  },
  redo: () => {
    // simplified: redo not restoring removed items in demo — noop placeholder
  },
  canUndo: () => get().historyIndex >= 0,
  canRedo: () => false,
}))

export function useMeasurePickHandler(tool: string, modelId: string, calibration: Calibration | null) {
  return {
    onPick: (p: Vec3) => {
      const store = useWorkbenchSessionStore.getState()
      if (tool === 'measure') {
        if (!calibration) {
          const calPts = [...store.calibrationPoints, p].slice(0, 2)
          store.setCalibrationPoints(calPts)
          return
        }
        const pending = [...store.measurePending, p]
        if (pending.length < 2) {
          store.setMeasurePending(pending)
          return
        }
        const sceneDist = distance3(pending[0], pending[1])
        const real = scaleDistance(sceneDist, {
          sceneDist: calibration.sceneDistance,
          realDist: calibration.realDistance,
        })
        store.addMeasurement({
          modelId,
          pointA: pending[0],
          pointB: pending[1],
          screenDistance: sceneDist,
          physicalDistance: real ?? undefined,
          unit: calibration.unit,
          calibrated: Boolean(real != null),
        })
        store.setMeasurePending([])
        return
      }
      if (tool === 'annotate') {
        store.addAnnotation({
          modelId,
          type: 'point',
          position: p,
          text: '标注',
        })
      }
    },
  }
}