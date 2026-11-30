import type { PointerEvent } from 'react'
import {
  localBounds,
  localToWorld,
  resizeHandlePositions,
  rotateHandleLocal,
  type ResizeHandle,
} from '@/domain/drawing/geometry'
import type { DrawingObject } from '@/domain/drawing/types'

const HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

const CURSOR: Record<ResizeHandle, string> = {
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
}

export type SelectionInteraction =
  | { kind: 'resize'; handle: ResizeHandle }
  | { kind: 'rotate' }
  | { kind: 'line-endpoint'; endpoint: 0 | 1 }
  | { kind: 'poly-vertex'; index: number }

export function SelectionOverlay({
  obj,
  zoom,
  locked,
  onInteract,
}: {
  obj: DrawingObject
  zoom: number
  locked?: boolean
  onInteract: (e: PointerEvent, interaction: SelectionInteraction) => void
}) {
  const r = Math.max(4, 5 / zoom)
  const stroke = 1 / zoom
  const t = obj.transform
  const groupTransform = `translate(${t.x} ${t.y}) rotate(${t.rotation}) scale(${t.scaleX} ${t.scaleY})`

  if (obj.type === 'line' || obj.type === 'arrow' || obj.type === 'dimension') {
    const p0 = { x: 0, y: 0 }
    const p1 = { x: obj.x2, y: obj.y2 }
    // endpoints in local; inverse scale so circles stay round
    const sx = Math.abs(t.scaleX) || 1
    const sy = Math.abs(t.scaleY) || 1
    return (
      <g className="drawing-edit-chrome" pointerEvents={locked ? 'none' : 'auto'}>
        <g transform={groupTransform}>
          <line
            x1={p0.x}
            y1={p0.y}
            x2={p1.x}
            y2={p1.y}
            stroke="transparent"
            strokeWidth={12 / zoom / Math.max(sx, sy)}
            style={{ cursor: locked ? 'default' : 'move' }}
          />
          {[p0, p1].map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={r / Math.max(sx, sy)}
              fill="#fff"
              stroke="#8a93a3"
              strokeWidth={stroke / Math.max(sx, sy)}
              style={{ cursor: locked ? 'default' : 'crosshair' }}
              onPointerDown={(e) => {
                e.stopPropagation()
                if (locked) return
                onInteract(e, { kind: 'line-endpoint', endpoint: i as 0 | 1 })
              }}
            />
          ))}
        </g>
      </g>
    )
  }

  const bounds = localBounds(obj)
  const handles = resizeHandlePositions(bounds)
  const rot = rotateHandleLocal(bounds, 28 / zoom)
  const midTop = handles.n
  const sx = Math.abs(t.scaleX) || 1
  const sy = Math.abs(t.scaleY) || 1
  // Compensate scale so chrome looks circular/constant in screen space
  const hr = r / ((sx + sy) / 2)

  return (
    <g className="drawing-edit-chrome" pointerEvents={locked ? 'none' : 'auto'}>
      <g transform={groupTransform}>
        <rect
          x={bounds.x}
          y={bounds.y}
          width={bounds.width}
          height={bounds.height}
          fill="none"
          stroke="#b0b6c0"
          strokeWidth={stroke / Math.max(sx, sy)}
          pointerEvents="none"
        />
        <line
          x1={midTop.x}
          y1={midTop.y}
          x2={rot.x}
          y2={rot.y}
          stroke="#b0b6c0"
          strokeWidth={stroke / Math.max(sx, sy)}
          pointerEvents="none"
        />
        {/* rotate handle */}
        <g
          transform={`translate(${rot.x} ${rot.y}) scale(${1 / sx} ${1 / sy})`}
          style={{ cursor: locked ? 'default' : 'grab' }}
          onPointerDown={(e) => {
            e.stopPropagation()
            if (locked) return
            onInteract(e, { kind: 'rotate' })
          }}
        >
          <circle r={r + 2} fill="#fff" stroke="#8a93a3" strokeWidth={1} />
          <path
            d="M -3 -1 A 3.5 3.5 0 1 1 -1 3"
            fill="none"
            stroke="#5a6474"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
          <path d="M -3 -2.5 L -3 -0.2 L -1 -1.2" fill="#5a6474" stroke="none" />
        </g>
        {HANDLES.map((h) => (
          <circle
            key={h}
            cx={handles[h].x}
            cy={handles[h].y}
            r={hr}
            fill="#fff"
            stroke="#8a93a3"
            strokeWidth={stroke / Math.max(sx, sy)}
            style={{ cursor: locked ? 'default' : CURSOR[h] }}
            onPointerDown={(e) => {
              e.stopPropagation()
              if (locked) return
              onInteract(e, { kind: 'resize', handle: h })
            }}
          />
        ))}
        {obj.type === 'polyline'
          ? obj.points.map((p, i) => (
              <circle
                key={`v${i}`}
                cx={p.x}
                cy={p.y}
                r={hr * 0.85}
                fill="#3185ff"
                stroke="#fff"
                strokeWidth={stroke / Math.max(sx, sy)}
                style={{ cursor: locked ? 'default' : 'pointer' }}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  if (locked) return
                  onInteract(e, { kind: 'poly-vertex', index: i })
                }}
              />
            ))
          : null}
      </g>
      {/* invisible hit aid in world for rotate when scale is weird — optional */}
      {false ? (
        <circle
          cx={localToWorld(obj, rot).x}
          cy={localToWorld(obj, rot).y}
          r={1}
          fill="none"
        />
      ) : null}
    </g>
  )
}
