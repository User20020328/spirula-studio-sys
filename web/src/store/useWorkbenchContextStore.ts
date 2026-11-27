import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export type WorkbenchMode = 'view' | 'edit'

interface WorkbenchContextState {
  mode: WorkbenchMode
  reportId?: string
  reportKind?: string
  returnPath?: string
  pinnedModelVersionId?: string
  pendingScreenshotId?: string
  setContext: (ctx: Partial<WorkbenchContextState>) => void
  clearContext: () => void
}

export const useWorkbenchContextStore = create<WorkbenchContextState>()(
  persist(
    (set) => ({
      mode: 'edit',
      setContext: (ctx) => set((s) => ({ ...s, ...ctx })),
      clearContext: () =>
        set({
          mode: 'edit',
          reportId: undefined,
          reportKind: undefined,
          returnPath: undefined,
          pinnedModelVersionId: undefined,
          pendingScreenshotId: undefined,
        }),
    }),
    {
      name: 'spirula-workbench-ctx',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
)