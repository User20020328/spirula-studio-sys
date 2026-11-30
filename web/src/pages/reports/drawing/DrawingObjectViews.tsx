import type { PointerEvent } from 'react'
import { dimensionLabel } from '@/domain/drawing/calibration'
import {
  getGbtSymbol,
  resolveGbtSymbolHref,
} from '@/domain/drawing/gbtSymbolCatalog'
import { DEFAULT_PAPER_LINE_WIDTH_B_MM } from '@/domain/drawing/lineStyles'
import { pointsToSvgPath, resolveStrokeGeometry } from '@/domain/drawing/lineStyleGeometry'
import type { DrawingCalibration, DrawingObject, DrawingStyle } from '@/domain/drawing/types'

function assetBase() {
  return (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'
}

function strokeProps(style: DrawingStyle, paperLineWidthBMm: number, points: { x: number; y: number }[]) {
  const geom = resolveStrokeGeometry({
    code: style.lineStyleCode,
    points,
    paperLineWidthBMm,
    customStrokeWidth: style.strokeWidth,
  })
  const dash =
    geom.dashArray.length > 0
      ? geom.dashArray.join(' ')
      : style.lineStyleCode
        ? undefined
        : style.strokeDasharray
  return { geom, dash }
}

const PATH_QUALITY = {
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  shapeRendering: 'geometricPrecision' as const,
}

export function DrawingObjectView({
  obj,
  selected: _selected,
  calibration,
  paperLineWidthBMm = DEFAULT_PAPER_LINE_WIDTH_B_MM,
  onPointerDown,
}: {
  obj: DrawingObject
  selected: boolean
  calibration: DrawingCalibration
  paperLineWidthBMm?: number
  onPointerDown: (e: PointerEvent, id: string) => void
}) {
  void _selected
  const t = obj.transform
  const common = {
    opacity: obj.style.opacity,
    stroke: obj.style.stroke,
    fill: obj.style.fill === 'none' ? 'none' : obj.style.fill,
    transform: `translate(${t.x} ${t.y}) rotate(${t.rotation}) scale(${t.scaleX} ${t.scaleY})`,
    onPointerDown: (e: PointerEvent) => onPointerDown(e, obj.id),
    style: { cursor: 'pointer' } as const,
  }

  switch (obj.type) {
    case 'line': {
      const { geom, dash } = strokeProps(obj.style, paperLineWidthBMm, [
        { x: 0, y: 0 },
        { x: obj.x2, y: obj.y2 },
      ])
      return (
        <g {...common} strokeWidth={geom.lineWidth} strokeDasharray={dash} {...PATH_QUALITY}>
          <path d={pointsToSvgPath(geom.points)} fill="none" />
        </g>
      )
    }
    case 'arrow': {
      const { geom, dash } = strokeProps(obj.style, paperLineWidthBMm, [
        { x: 0, y: 0 },
        { x: obj.x2, y: obj.y2 },
      ])
      return (
        <g {...common} strokeWidth={geom.lineWidth} strokeDasharray={dash} {...PATH_QUALITY}>
          <path d={pointsToSvgPath(geom.points)} fill="none" markerEnd="url(#arrowHead)" />
        </g>
      )
    }
    case 'polyline': {
      const raw = obj.points.length ? obj.points : [{ x: 0, y: 0 }]
      const { geom, dash } = strokeProps(obj.style, paperLineWidthBMm, raw)
      return (
        <g {...common} strokeWidth={geom.lineWidth} strokeDasharray={dash} {...PATH_QUALITY}>
          <path d={pointsToSvgPath(geom.points, obj.closed)} fill="none" />
        </g>
      )
    }
    case 'rect':
      return (
        <g
          {...common}
          strokeWidth={obj.style.strokeWidth}
          strokeDasharray={obj.style.strokeDasharray}
          {...PATH_QUALITY}
        >
          <rect x={0} y={0} width={obj.width} height={obj.height} />
        </g>
      )
    case 'ellipse':
      return (
        <g
          {...common}
          strokeWidth={obj.style.strokeWidth}
          strokeDasharray={obj.style.strokeDasharray}
          {...PATH_QUALITY}
        >
          <ellipse cx={0} cy={0} rx={obj.rx} ry={obj.ry} />
        </g>
      )
    case 'text':
      return (
        <g {...common}>
          <text x={0} y={0} fontSize={obj.style.fontSize ?? 14} fill={obj.style.stroke} stroke="none">
            {obj.text}
          </text>
        </g>
      )
    case 'dimension': {
      const label = dimensionLabel(
        { x: t.x, y: t.y },
        { x: t.x + obj.x2, y: t.y + obj.y2 },
        calibration,
        obj.labelOverride,
      )
      const { geom, dash } = strokeProps(
        { ...obj.style, lineStyleCode: obj.style.lineStyleCode ?? 'B' },
        paperLineWidthBMm,
        [
          { x: 0, y: 0 },
          { x: obj.x2, y: obj.y2 },
        ],
      )
      return (
        <g {...common} strokeWidth={geom.lineWidth} strokeDasharray={dash} {...PATH_QUALITY}>
          <path d={pointsToSvgPath(geom.points)} fill="none" />
          <text
            x={obj.x2 / 2}
            y={obj.y2 / 2 - 6}
            fontSize={12}
            fill={obj.style.stroke}
            stroke="none"
            textAnchor="middle"
          >
            {label}
          </text>
        </g>
      )
    }
    case 'symbol': {
      const meta = getGbtSymbol(obj.symbolId)
      const href =
        resolveGbtSymbolHref(obj.symbolId, assetBase()) ??
        (obj.legacySymbol ? `${assetBase().replace(/\/$/, '')}/scene-symbols/${obj.symbolId}.svg` : undefined)
      return (
        <g {...common} stroke="none" fill="none">
          {href ? (
            <image href={href} width={obj.width} height={obj.height} preserveAspectRatio="xMidYMid meet" />
          ) : (
            <rect
              width={obj.width}
              height={obj.height}
              fill="none"
              stroke="#c00"
              strokeWidth={1}
              strokeDasharray="3 2"
            />
          )}
          {obj.legacySymbol ? (
            <title>旧符号 ID，请替换为 GB/T 11797 符号</title>
          ) : meta ? (
            <title>
              {meta.nameZh} · 表{meta.table}-{meta.row}
              {meta.isExtraExample ? '（补充示例）' : ''} · {meta.status}
            </title>
          ) : null}
        </g>
      )
    }
    default:
      return null
  }
}
