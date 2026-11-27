import { create } from 'zustand'

const MIN_SIDE = 180
const MAX_SIDE = 480
const DEFAULT_LEFT = 260
const DEFAULT_RIGHT = 300

function clamp(w: number) {
  return Math.min(MAX_SIDE, Math.max(MIN_SIDE, w))
}

interface WorkbenchLayoutState {
  leftWidth: number
  rightWidth: number
  rightOpen: boolean
  setLeftWidth: (w: number) => void
  setRightWidth: (w: number) => void
  setRightOpen: (open: boolean) => void
  adjustLeft: (delta: number) => void
  adjustRight: (delta: number) => void
}

export const useWorkbenchLayoutStore = create<WorkbenchLayoutState>((set, get) => ({
  leftWidth: DEFAULT_LEFT,
  rightWidth: DEFAULT_RIGHT,
  rightOpen: true,
  setLeftWidth: (leftWidth) => set({ leftWidth: clamp(leftWidth) }),
  setRightWidth: (rightWidth) => set({ rightWidth: clamp(rightWidth) }),
  setRightOpen: (rightOpen) => set({ rightOpen }),
  adjustLeft: (delta) => set({ leftWidth: clamp(get().leftWidth + delta) }),
  adjustRight: (delta) => set({ rightWidth: clamp(get().rightWidth - delta) }),
}))

export const WORKBENCH_LAYOUT_LIMITS = { MIN_SIDE, MAX_SIDE }