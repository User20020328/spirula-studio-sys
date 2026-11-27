import { create } from 'zustand'
import type { ReportFieldsMap } from '@/services/types'

interface ReportDraftState {
  reportId?: string
  fieldsDraft?: ReportFieldsMap
  dirty: boolean
  saving: 'idle' | 'saving' | 'success' | 'error'
  setDirty: (v: boolean) => void
  setSaving: (s: ReportDraftState['saving']) => void
  hydrate: (reportId: string, fields: ReportFieldsMap) => void
  patchFields: (partial: ReportFieldsMap) => void
  setFieldsDraft: (fields: ReportFieldsMap) => void
  clearDraft: () => void
}

export const useReportDraftStore = create<ReportDraftState>((set, get) => ({
  dirty: false,
  saving: 'idle',
  setDirty: (v) => set({ dirty: v }),
  setSaving: (saving) => set({ saving }),
  hydrate: (reportId, fields) => {
    const cur = get()
    if (cur.reportId === reportId && cur.fieldsDraft && cur.dirty) {
      // 保留未保存草稿（从绘图返回）
      return
    }
    set({ reportId, fieldsDraft: { ...fields }, dirty: false, saving: 'idle' })
  },
  patchFields: (partial) => {
    const cur = get().fieldsDraft ?? {}
    set({ fieldsDraft: { ...cur, ...partial }, dirty: true })
  },
  setFieldsDraft: (fields) => set({ fieldsDraft: { ...fields }, dirty: true }),
  clearDraft: () => set({ reportId: undefined, fieldsDraft: undefined, dirty: false, saving: 'idle' }),
}))
