import type { PointerEvent } from 'react'
import { formatSceneMeasure } from '@/domain/sceneDrawing/calibration'
import type { SceneCalibration, SceneDrawingObject } from '@/domain/sceneDrawing/types'

export function SceneObjectView({
  obj,
  selected,
  calibration,
  onPointerDown,
}: {
  obj: SceneDrawingObject
  selected: boolean
  calibration: SceneCalibration
  onPointerDown: (e: PointerEvent, id: string) => void
}) {
  const common = {
    opacity: obj.style.opacity,
    stroke: obj.style.stroke,
    strokeWidth: Math.max(1.5, obj.style.strokeWidthMm * 3),
    fill: obj.style.fill === 'none' ? 'none' : obj.style.fill,
    onPointerDown: (e: PointerEvent) => onPointerDown(e, obj.id),
    style: { cursor: 'pointer' } as const,
  }

  const selStroke = selected ? (
    <rect
      x={bounds(obj).x - 4}
      y={bounds(obj).y - 4}
      width={bounds(obj).w + 8}
      height={bounds(obj).h + 8}
      fill="none"
      stroke="#3185ff"
      strokeWidth={1}
      strokeDasharray="4 2"
      pointerEvents="none"
      className="scene-edit-chrome"
    />
  ) : null

  switch (obj.type) {
    case 'dimension': {
      const label = formatSceneMeasure(obj.a, obj.b, calibration, obj.labelOverride)
      return (
        <g {...common}>
          <line x1={obj.a.x} y1={obj.a.y} x2={obj.b.x} y2={obj.b.y} />
          <Endpoint x={obj.a.x} y={obj.a.y} x2={obj.b.x} y2={obj.b.y} style={obj.endpointStyle} reverse />
          <Endpoint x={obj.b.x} y={obj.b.y} x2={obj.a.x} y2={obj.a.y} style={obj.endpointStyle} />
          <text
            x={(obj.a.x + obj.b.x) / 2}
            y={(obj.a.y + obj.b.y) / 2 - 6}
            fill={obj.style.stroke}
            stroke="none"
            fontSize={12}
            textAnchor="middle"
          >
            {label}
          </text>
          {selStroke}
        </g>
      )
    }
    case 'continuousDimension':
      return (
        <g {...common}>
          {obj.points.slice(0, -1).map((p, i) => {
            const n = obj.points[i + 1]
            const label = formatSceneMeasure(p, n, calibration)
            return (
              <g key={i}>
                <line x1={p.x} y1={p.y} x2={n.x} y2={n.y} />
                <text x={(p.x + n.x) / 2} y={(p.y + n.y) / 2 - 4} fill={obj.style.stroke} stroke="none" fontSize={11}>
                  {label}
                </text>
              </g>
            )
          })}
          {selStroke}
        </g>
      )
    case 'text':
      return (
        <g {...common} transform={`translate(${obj.position.x} ${obj.position.y}) rotate(${obj.rotation})`}>
          <text x={0} y={0} fill={obj.style.stroke} stroke="none" fontSize={14}>
            {obj.text}
          </text>
          {selected ? (
            <rect x={-4} y={-16} width={Math.max(40, obj.text.length * 8)} height={22} fill="none" stroke="#3185ff" strokeDasharray="4 2" className="scene-edit-chrome" />
          ) : null}
        </g>
      )
    case 'callout':
      return (
        <g {...common}>
          <line x1={obj.anchor.x} y1={obj.anchor.y} x2={obj.textPos.x} y2={obj.textPos.y} />
          <circle cx={obj.anchor.x} cy={obj.anchor.y} r={3} fill={obj.style.stroke} />
          <text x={obj.textPos.x + 4} y={obj.textPos.y} fill={obj.style.stroke} stroke="none" fontSize={12}>
            {obj.text}
          </text>
          {selStroke}
        </g>
      )
    case 'arrow':
      return (
        <g {...common}>
          <line x1={obj.a.x} y1={obj.a.y} x2={obj.b.x} y2={obj.b.y} markerEnd="url(#sceneArrowHead)" />
          {selStroke}
        </g>
      )
    case 'magnifier':
      return (
        <g {...common} stroke="#ffcc00">
          <rect x={obj.source.x} y={obj.source.y} width={obj.source.width} height={obj.source.height} fill="none" />
          <rect x={obj.view.x} y={obj.view.y} width={obj.view.width} height={obj.view.height} fill="rgba(0,0,0,0.15)" />
          <line x1={obj.source.x + obj.source.width} y1={obj.source.y} x2={obj.view.x} y2={obj.view.y} />
          <text x={obj.view.x + 4} y={obj.view.y + 14} fill="#ffcc00" stroke="none" fontSize={11}>
            ×{obj.magnification}
          </text>
          {selStroke}
        </g>
      )
    case 'overviewBox':
      return (
        <g {...common}>
          <rect
            x={obj.rect.x}
            y={obj.rect.y}
            width={obj.rect.width}
            height={obj.rect.height}
            fill="none"
            strokeDasharray="6 4"
          />
          <text x={obj.rect.x + 4} y={obj.rect.y + 14} fill={obj.style.stroke} stroke="none" fontSize={12}>
            {obj.title || '尺寸总览'}
          </text>
          {selStroke}
        </g>
      )
    default:
      return null
  }
}

function Endpoint({
  x,
  y,
  x2,
  y2,
  style,
  reverse,
}: {
  x: number
  y: number
  x2: number
  y2: number
  style: 'arrow' | 'dot' | 'slash'
  reverse?: boolean
}) {
  const ang = Math.atan2(y - y2, x - x2) + (reverse ? Math.PI : 0)
  if (style === 'dot') return <circle cx={x} cy={y} r={3.5} fill="currentColor" stroke="none" />
  if (style === 'slash') {
    const len = 8
    return (
      <line
        x1={x + Math.cos(ang + Math.PI / 2) * len}
        y1={y + Math.sin(ang + Math.PI / 2) * len}
        x2={x - Math.cos(ang + Math.PI / 2) * len}
        y2={y - Math.sin(ang + Math.PI / 2) * len}
      />
    )
  }
  const size = 9
  const d = `M${x} ${y} L${x - size * Math.cos(ang - 0.4)} ${y - size * Math.sin(ang - 0.4)} L${x - size * Math.cos(ang + 0.4)} ${y - size * Math.sin(ang + 0.4)} Z`
  return <path d={d} fill="currentColor" stroke="none" />
}

function bounds(obj: SceneDrawingObject) {
  switch (obj.type) {
    case 'dimension':
    case 'arrow':
      return {
        x: Math.min(obj.a.x, obj.b.x),
        y: Math.min(obj.a.y, obj.b.y),
        w: Math.abs(obj.b.x - obj.a.x),
        h: Math.abs(obj.b.y - obj.a.y),
      }
    case 'continuousDimension': {
      const xs = obj.points.map((p) => p.x)
      const ys = obj.points.map((p) => p.y)
      return {
        x: Math.min(...xs),
        y: Math.min(...ys),
        w: Math.max(...xs) - Math.min(...xs),
        h: Math.max(...ys) - Math.min(...ys),
      }
    }
    case 'text':
      return { x: obj.position.x, y: obj.position.y - 14, w: 80, h: 20 }
    case 'callout':
      return {
        x: Math.min(obj.anchor.x, obj.textPos.x),
        y: Math.min(obj.anchor.y, obj.textPos.y),
        w: Math.abs(obj.textPos.x - obj.anchor.x) + 40,
        h: Math.abs(obj.textPos.y - obj.anchor.y) + 20,
      }
    case 'magnifier':
      return {
        x: Math.min(obj.source.x, obj.view.x),
        y: Math.min(obj.source.y, obj.view.y),
        w: Math.max(obj.source.x + obj.source.width, obj.view.x + obj.view.width) - Math.min(obj.source.x, obj.view.x),
        h: Math.max(obj.source.y + obj.source.height, obj.view.y + obj.view.height) - Math.min(obj.source.y, obj.view.y),
      }
    case 'overviewBox':
      return { x: obj.rect.x, y: obj.rect.y, w: obj.rect.width, h: obj.rect.height }
    default:
      return { x: 0, y: 0, w: 40, h: 40 }
  }
}
