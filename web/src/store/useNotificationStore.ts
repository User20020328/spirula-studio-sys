import { create } from 'zustand'
import type { AsyncNotification } from '@/services/types'
import { newId } from '@/services/mock/mockDb'

interface NotificationState {
  items: AsyncNotification[]
  push: (item: Omit<AsyncNotification, 'id' | 'read' | 'createdAt'>) => void
  markRead: (id: string) => void
  markAllRead: () => void
}

export const useNotificationStore = create<NotificationState>((set) => ({
  items: [],
  push: (item) =>
    set((s) => ({
      items: [
        {
          ...item,
          id: newId('notice'),
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...s.items,
      ].slice(0, 50),
    })),
  markRead: (id) =>
    set((s) => ({
      items: s.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
    })),
  markAllRead: () =>
    set((s) => ({
      items: s.items.map((n) => ({ ...n, read: true })),
    })),
}))