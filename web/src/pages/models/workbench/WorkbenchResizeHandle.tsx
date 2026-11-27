import { useCallback, useEffect, useRef } from 'react'

interface Props {
  onDelta: (dx: number) => void
  side: 'left' | 'right'
}

export function WorkbenchResizeHandle({ onDelta, side }: Props) {
  const dragging = useRef(false)

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return
    dragging.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [])

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current) return
      const dx = side === 'left' ? e.movementX : -e.movementX
      if (dx !== 0) onDelta(dx)
    },
    [onDelta, side],
  )

  const endDrag = useCallback((e: React.PointerEvent) => {
    if (!dragging.current) return
    dragging.current = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* released */
    }
  }, [])

  useEffect(() => {
    return () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [])

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      title="拖动调整宽度"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        flex: '0 0 6px',
        width: 6,
        cursor: 'col-resize',
        background: 'transparent',
        position: 'relative',
        zIndex: 2,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: side === 'left' ? 'auto' : 0,
          right: side === 'left' ? 0 : 'auto',
          width: 1,
          background: 'var(--border-subtle)',
        }}
      />
    </div>
  )
}