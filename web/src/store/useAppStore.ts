import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getApiMode } from '@/services'

interface AppState {
  currentProjectId: string | null
  demoMode: boolean
  connectionStatus: 'demo' | 'connected' | 'disconnected'
  reducedMotion: boolean
  setCurrentProjectId: (id: string | null) => void
  setReducedMotion: (v: boolean) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      currentProjectId: 'proj-intersection',
      demoMode: true,
      connectionStatus: getApiMode() === 'mock' ? 'demo' : 'disconnected',
      reducedMotion: false,
      setCurrentProjectId: (id) => set({ currentProjectId: id }),
      setReducedMotion: (v) => set({ reducedMotion: v }),
    }),
    { name: 'spirula-app' },
  ),
)