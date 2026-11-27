import type { PointerEvent } from 'react'
import { dimensionLabel } from '@/domain/drawing/calibration'
import type { DrawingCalibration, DrawingObject } from '@/domain/drawing/types'
import { SCENE_SYMBOLS } from '@/domain/drawing/symbolCatalog'

export function DrawingObjectView({
  obj,
  selected,
  calibration,
  onPointerDown,
}: {
  obj: DrawingObject
  selected: boolean
  calibration: DrawingCalibration
  onPointerDown: (e: PointerEvent, id: string) => void
}) {
  const t = obj.transform
  const common = {
    opacity: obj.style.opacity,
    stroke: obj.style.stroke,
    strokeWidth: obj.style.strokeWidth,
    fill: obj.style.fill === 'none' ? 'none' : obj.style.fill,
    strokeDasharray: obj.style.strokeDasharray,
    transform: `translate(${t.x} ${t.y}) rotate(${t.rotation}) scale(${t.scaleX} ${t.scaleY})`,
    onPointerDown: (e: PointerEvent) => onPointerDown(e, obj.id),
    style: { cursor: 'pointer' } as const,
  }

  const sel = selected ? (
    <rect
      x={-4}
      y={-4}
      width={boxW(obj) + 8}
      height={boxH(obj) + 8}
      fill="none"
      stroke="#3185ff"
      strokeWidth={1}
      strokeDasharray="4 2"
      pointerEvents="none"
      className="drawing-edit-chrome"
    />
  ) : null

  switch (obj.type) {
    case 'line':
      return (
        <g {...common}>
          <line x1={0} y1={0} x2={obj.x2} y2={obj.y2} />
          {sel}
        </g>
      )
    case 'arrow':
      return (
        <g {...common}>
          <line x1={0} y1={0} x2={obj.x2} y2={obj.y2} markerEnd="url(#arrowHead)" />
          {sel}
        </g>
      )
    case 'polyline': {
      const d = obj.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ') + (obj.closed ? ' Z' : '')
      return (
        <g {...common}>
          <path d={d} />
          {sel}
        </g>
      )
    }
    case 'rect':
      return (
        <g {...common}>
          <rect x={0} y={0} width={obj.width} height={obj.height} />
          {sel}
        </g>
      )
    case 'ellipse':
      return (
        <g {...common}>
          <ellipse cx={0} cy={0} rx={obj.rx} ry={obj.ry} />
          {sel}
        </g>
      )
    case 'text':
      return (
        <g {...common}>
          <text x={0} y={0} fontSize={obj.style.fontSize ?? 14} fill={obj.style.stroke} stroke="none">
            {obj.text}
          </text>
          {sel}
        </g>
      )
    case 'dimension': {
      const label = dimensionLabel({ x: t.x, y: t.y }, { x: t.x + obj.x2, y: t.y + obj.y2 }, calibration, obj.labelOverride)
      return (
        <g {...common}>
          <line x1={0} y1={0} x2={obj.x2} y2={obj.y2} />
          <text x={obj.x2 / 2} y={obj.y2 / 2 - 6} fontSize={12} fill={obj.style.stroke} stroke="none" textAnchor="middle">
            {label}
          </text>
          {sel}
        </g>
      )
    }
    case 'symbol': {
      const meta = SCENE_SYMBOLS.find((s) => s.id === obj.symbolId)
      return (
        <g {...common}>
          <image href={meta?.href ?? `/scene-symbols/${obj.symbolId}.svg`} width={obj.width} height={obj.height} />
          {sel}
        </g>
      )
    }
    default:
      return null
  }
}

function boxW(obj: DrawingObject) {
  if (obj.type === 'rect' || obj.type === 'symbol') return Math.abs(obj.width)
  if (obj.type === 'ellipse') return Math.abs(obj.rx) * 2
  if (obj.type === 'line' || obj.type === 'arrow' || obj.type === 'dimension') return Math.abs(obj.x2)
  return 40
}

function boxH(obj: DrawingObject) {
  if (obj.type === 'rect' || obj.type === 'symbol') return Math.abs(obj.height)
  if (obj.type === 'ellipse') return Math.abs(obj.ry) * 2
  if (obj.type === 'line' || obj.type === 'arrow' || obj.type === 'dimension') return Math.abs(obj.y2)
  return 24
}
