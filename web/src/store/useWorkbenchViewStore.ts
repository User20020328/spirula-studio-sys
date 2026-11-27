import { create } from 'zustand'

export type CameraPreset = 'top' | 'front' | 'side' | 'reset'

export interface LayerVisibility {
  pointCloud: boolean
  grid: boolean
  axes: boolean
  cameras: boolean
  measurements: boolean
  annotations: boolean
  vehicles: boolean
}

export interface DisplaySettings {
  background: string
  exposure: number
}

interface ViewState {
  projection: 'perspective' | 'orthographic'
  layerVisibility: LayerVisibility
  displaySettings: DisplaySettings
  cameraVersion: number
  lastPreset: CameraPreset
  setProjection: (p: 'perspective' | 'orthographic') => void
  setLayer: (key: keyof LayerVisibility, v: boolean) => void
  setDisplay: (patch: Partial<DisplaySettings>) => void
  bumpCamera: () => void
  applyPreset: (preset: CameraPreset) => void
}

export const useWorkbenchViewStore = create<ViewState>((set) => ({
  projection: 'perspective',
  lastPreset: 'reset',
  layerVisibility: {
    pointCloud: true,
    grid: true,
    axes: true,
    cameras: false,
    measurements: true,
    annotations: true,
    vehicles: true,
  },
  displaySettings: {
    background: '#0a1628',
    exposure: 1,
  },
  cameraVersion: 0,
  setProjection: (projection) => set({ projection }),
  setLayer: (key, v) =>
    set((s) => ({
      layerVisibility: { ...s.layerVisibility, [key]: v },
    })),
  setDisplay: (patch) =>
    set((s) => ({
      displaySettings: { ...s.displaySettings, ...patch },
    })),
  bumpCamera: () => set((s) => ({ cameraVersion: s.cameraVersion + 1 })),
  applyPreset: (lastPreset) => set((s) => ({ cameraVersion: s.cameraVersion + 1, lastPreset })),
}))

export const CAMERA_PRESETS: Record<CameraPreset, { position: [number, number, number]; target: [number, number, number] }> = {
  top: { position: [0, 12, 0.01], target: [0, 0.25, 0] },
  front: { position: [0, 2, 10], target: [0, 0.25, 0] },
  side: { position: [10, 2, 0], target: [0, 0.25, 0] },
  reset: { position: [4, 3, 6], target: [0, 0.25, 0] },
}