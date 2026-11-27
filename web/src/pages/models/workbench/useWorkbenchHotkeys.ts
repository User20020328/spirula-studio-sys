import { useEffect } from 'react'
import { useEditSessionStore } from '@/store/useEditSessionStore'
import { useWorkbenchSessionStore } from '@/store/useWorkbenchSessionStore'

export function useWorkbenchHotkeys(viewportFocused: boolean, onEsc?: () => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) return
      if (!viewportFocused) return
      if (e.key === 'Escape') {
        onEsc?.()
        useEditSessionStore.getState().cancelGesture()
        useEditSessionStore.getState().clearPreview()
      }
      if (e.ctrlKey && e.key === 'z') {
        e.preventDefault()
        useEditSessionStore.getState().undo()
        useWorkbenchSessionStore.getState().undo()
      }
      if (e.ctrlKey && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) {
        e.preventDefault()
        useEditSessionStore.getState().redo()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [viewportFocused, onEsc])
}