import { create } from 'zustand'

export type TransformGizmoMode = 'translate' | 'rotate' | 'scale'
export type TransformPivot = 'median' | 'origin'

interface WorkbenchTransformState {
  gizmoMode: TransformGizmoMode
  pivot: TransformPivot
  setGizmoMode: (m: TransformGizmoMode) => void
  setPivot: (p: TransformPivot) => void
}

export const useWorkbenchTransformStore = create<WorkbenchTransformState>((set) => ({
  gizmoMode: 'translate',
  pivot: 'median',
  setGizmoMode: (gizmoMode) => set({ gizmoMode }),
  setPivot: (pivot) => set({ pivot }),
}))