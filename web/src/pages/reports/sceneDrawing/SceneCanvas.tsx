import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { applySceneCalibration } from '@/domain/sceneDrawing/calibration'
import { imageEditCssFilter } from '@/domain/sceneDrawing/imageTransform'
import { newSceneObjectId } from '@/domain/sceneDrawing/ops'
import {
  DEFAULT_SCENE_STYLE,
  type SceneDrawingObject,
  type SceneVec2,
} from '@/domain/sceneDrawing/types'
import { SceneObjectView } from '@/pages/reports/sceneDrawing/SceneObjectViews'
import { getBlob } from '@/services/persistence/blobStore'
import { useSceneDrawingSessionStore } from '@/store/useSceneDrawingSessionStore'

export function SceneCanvas() {
  const svgRef = useRef<SVGSVGElement>(null)
  const {
    doc,
    tool,
    selectedIds,
    pan,
    zoom,
    commit,
    setSelected,
    setView,
    setTool,
  } = useSceneDrawingSessionStore()

  const [draftStart, setDraftStart] = useState<SceneVec2 | null>(null)
  const [draftCurrent, setDraftCurrent] = useState<SceneVec2 | null>(null)
  const [polyPoints, setPolyPoints] = useState<SceneVec2[]>([])
  const [dragIds, setDragIds] = useState<string[] | null>(null)
  const [dragOrigin, setDragOrigin] = useState<SceneVec2 | null>(null)
  const [spacePan, setSpacePan] = useState(false)
  const [bgUrl, setBgUrl] = useState<string>()
  const [calibratePts, setCalibratePts] = useState<SceneVec2[]>([])

  useEffect(() => {
    const assetId = doc?.workingImageAssetId || doc?.originalImageAssetId
    if (!assetId) {
      setBgUrl(undefined)
      return
    }
    let url: string | undefined
    void getBlob(assetId).then((blob) => {
      if (blob) {
        url = URL.createObjectURL(blob)
        setBgUrl(url)
      }
    })
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc?.workingImageAssetId, doc?.originalImageAssetId, doc?.updatedAt])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePan(true)
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const ids = useSceneDrawingSessionStore.getState().selectedIds
        if (ids.length) commit({ type: 'removeObjects', ids })
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePan(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [commit])

  if (!doc) return null

  const toLocal = (e: ReactPointerEvent): SceneVec2 => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const rect = svg.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left - pan.x) / zoom,
      y: (e.clientY - rect.top - pan.y) / zoom,
    }
  }

  const effectiveTool = spacePan ? 'pan' : tool

  const hitTest = (pt: SceneVec2) => {
    const layers = [...doc.layers].sort((a, b) => b.order - a.order)
    for (const layer of layers) {
      if (!layer.visible || layer.locked) continue
      const objs = doc.objects.filter((o) => o.layerId === layer.id)
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]
        if (pointNearObject(pt, o, 8)) return o
      }
    }
    return null
  }

  const onPointerDownBg = (e: ReactPointerEvent) => {
    const pt = toLocal(e)
    if (effectiveTool === 'pan') {
      setDragIds(['__pan__'])
      setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y })
      return
    }
    if (effectiveTool === 'select') {
      const hit = hitTest(pt)
      if (hit) {
        setSelected([hit.id])
        setDragIds([hit.id])
        setDragOrigin(pt)
      } else setSelected([])
      return
    }
    if (effectiveTool === 'calibrate') {
      const next = [...calibratePts, pt].slice(-2)
      setCalibratePts(next)
      if (next.length === 2) {
        const known = Number(window.prompt('两点之间的已知真实长度', '10') || '0')
        const unit = (window.prompt('单位 m/cm/mm', doc.calibration.unit) || 'm') as 'm' | 'cm' | 'mm'
        if (known > 0) {
          commit({
            type: 'setCalibration',
            calibration: applySceneCalibration(next[0], next[1], known, unit, doc.workingImageAssetId),
          })
        }
        setCalibratePts([])
        setTool('select')
      }
      return
    }
    if (effectiveTool === 'text') {
      const text = window.prompt('输入文字', '标注')
      if (!text) return
      const obj: SceneDrawingObject = {
        id: newSceneObjectId('text'),
        type: 'text',
        layerId: 'layer-anno',
        position: pt,
        text,
        rotation: 0,
        style: { ...DEFAULT_SCENE_STYLE },
      }
      commit({ type: 'addObject', object: obj })
      setSelected([obj.id])
      setTool('select')
      return
    }
    if (effectiveTool === 'continuousDimension') {
      setPolyPoints((prev) => [...prev, pt])
      return
    }
    setDraftStart(pt)
    setDraftCurrent(pt)
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    if (dragIds?.includes('__pan__') && dragOrigin) {
      setView({ pan: { x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y } })
      return
    }
    const pt = toLocal(e)
    if (dragIds && dragOrigin && !dragIds.includes('__pan__')) {
      const dx = pt.x - dragOrigin.x
      const dy = pt.y - dragOrigin.y
      const { replaceDoc } = useSceneDrawingSessionStore.getState()
      replaceDoc(
        {
          ...doc,
          objects: doc.objects.map((o) => {
            if (!dragIds.includes(o.id)) return o
            return translateObject(o, dx, dy)
          }),
        },
        true,
      )
      setDragOrigin(pt)
      return
    }
    if (draftStart) setDraftCurrent(pt)
  }

  const onPointerUp = () => {
    if (draftStart && draftCurrent && tool !== 'continuousDimension' && tool !== 'select' && tool !== 'pan' && tool !== 'text' && tool !== 'calibrate' && tool !== 'basemap') {
      const dx = draftCurrent.x - draftStart.x
      const dy = draftCurrent.y - draftStart.y
      if (Math.hypot(dx, dy) > 3) {
        let obj: SceneDrawingObject | null = null
        if (tool === 'dimension') {
          obj = {
            id: newSceneObjectId('dim'),
            type: 'dimension',
            layerId: 'layer-measure',
            a: draftStart,
            b: draftCurrent,
            valueSource: doc.calibration.status === 'calibrated' ? 'calibrated' : 'schematic',
            unit: doc.calibration.unit,
            endpointStyle: 'arrow',
            style: { ...DEFAULT_SCENE_STYLE },
          }
        }
        if (tool === 'arrow') {
          obj = {
            id: newSceneObjectId('arrow'),
            type: 'arrow',
            layerId: 'layer-anno',
            a: draftStart,
            b: draftCurrent,
            style: { ...DEFAULT_SCENE_STYLE },
          }
        }
        if (tool === 'callout') {
          obj = {
            id: newSceneObjectId('callout'),
            type: 'callout',
            layerId: 'layer-anno',
            anchor: draftStart,
            textPos: draftCurrent,
            text: window.prompt('引出说明', '基准点') || '基准点',
            style: { ...DEFAULT_SCENE_STYLE },
          }
        }
        if (tool === 'magnifier') {
          const w = Math.abs(dx)
          const h = Math.abs(dy)
          obj = {
            id: newSceneObjectId('mag'),
            type: 'magnifier',
            layerId: 'layer-magnifier',
            source: {
              x: Math.min(draftStart.x, draftCurrent.x),
              y: Math.min(draftStart.y, draftCurrent.y),
              width: w,
              height: h,
            },
            view: {
              x: Math.min(draftStart.x, draftCurrent.x) + w + 24,
              y: Math.min(draftStart.y, draftCurrent.y),
              width: w * 1.5,
              height: h * 1.5,
            },
            magnification: 2,
            style: { ...DEFAULT_SCENE_STYLE, stroke: '#ffcc00' },
          }
        }
        if (obj) {
          commit({ type: 'addObject', object: obj })
          setSelected([obj.id])
          setTool('select')
        }
      }
    }
    setDraftStart(null)
    setDraftCurrent(null)
    setDragIds(null)
    setDragOrigin(null)
  }

  const finishPoly = () => {
    if (polyPoints.length < 2) {
      setPolyPoints([])
      return
    }
    const obj: SceneDrawingObject = {
      id: newSceneObjectId('cdim'),
      type: 'continuousDimension',
      layerId: 'layer-measure',
      points: polyPoints,
      valueSource: doc.calibration.status === 'calibrated' ? 'calibrated' : 'schematic',
      unit: doc.calibration.unit,
      endpointStyle: 'arrow',
      style: { ...DEFAULT_SCENE_STYLE },
    }
    commit({ type: 'addObject', object: obj })
    setSelected([obj.id])
    setPolyPoints([])
    setTool('select')
  }

  const filter = imageEditCssFilter(doc.imageEdit)
  const sortedLayers = [...doc.layers].sort((a, b) => a.order - b.order)

  return (
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, background: '#1a2438', position: 'relative' }} onDoubleClick={finishPoly}>
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        style={{ display: 'block', background: '#1a2438', touchAction: 'none' }}
        onPointerDown={onPointerDownBg}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onWheel={(e) => {
          e.preventDefault()
          const next = Math.min(4, Math.max(0.2, zoom * (e.deltaY > 0 ? 0.9 : 1.1)))
          setView({ zoom: next })
        }}
      >
        <defs>
          <marker id="sceneArrowHead" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="#00e5ff" />
          </marker>
          <filter id="sceneImgFilter">
            {/* filter applied via CSS on foreignObject/image when possible */}
          </filter>
        </defs>
        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
          <rect x={0} y={0} width={doc.width} height={doc.height} fill="#222" />
          {bgUrl ? (
            <image
              href={bgUrl}
              width={doc.width}
              height={doc.height}
              preserveAspectRatio="xMidYMid meet"
              style={{ filter }}
            />
          ) : (
            <text x={24} y={40} fill="#9aabc5" fontSize={14}>
              请导入或选择实景底图
            </text>
          )}
          {sortedLayers.map((layer) =>
            !layer.visible ? null : (
              <g key={layer.id}>
                {doc.objects
                  .filter((o) => o.layerId === layer.id)
                  .map((o) => (
                    <SceneObjectView
                      key={o.id}
                      obj={o}
                      selected={selectedIds.includes(o.id)}
                      calibration={doc.calibration}
                      onPointerDown={(ev, id) => {
                        if (tool !== 'select' && !spacePan) return
                        ev.stopPropagation()
                        setSelected([id])
                        setDragIds([id])
                        setDragOrigin(toLocal(ev))
                      }}
                    />
                  ))}
              </g>
            ),
          )}
          {draftStart && draftCurrent ? (
            <rect
              x={Math.min(draftStart.x, draftCurrent.x)}
              y={Math.min(draftStart.y, draftCurrent.y)}
              width={Math.abs(draftCurrent.x - draftStart.x)}
              height={Math.abs(draftCurrent.y - draftStart.y)}
              fill="none"
              stroke="#3185ff"
              strokeDasharray="4 3"
              className="scene-edit-chrome"
            />
          ) : null}
          {polyPoints.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={3} fill="#3185ff" className="scene-edit-chrome" />
          ))}
          {calibratePts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={5} fill="#ff6b6b" className="scene-edit-chrome" />
          ))}
        </g>
      </svg>
      {tool === 'continuousDimension' ? (
        <div style={{ position: 'absolute', left: 12, bottom: 12, color: '#9aabc5', fontSize: 12 }} className="scene-edit-chrome">
          连续尺寸：单击加点，双击结束
        </div>
      ) : null}
      {tool === 'calibrate' ? (
        <div style={{ position: 'absolute', left: 12, bottom: 12, color: '#9aabc5', fontSize: 12 }} className="scene-edit-chrome">
          校准：依次点击已知长度的两个控制点
        </div>
      ) : null}
    </div>
  )
}

function translateObject(o: SceneDrawingObject, dx: number, dy: number): SceneDrawingObject {
  const m = (p: SceneVec2) => ({ x: p.x + dx, y: p.y + dy })
  switch (o.type) {
    case 'dimension':
      return { ...o, a: m(o.a), b: m(o.b) }
    case 'continuousDimension':
      return { ...o, points: o.points.map(m) }
    case 'text':
      return { ...o, position: m(o.position) }
    case 'callout':
      return { ...o, anchor: m(o.anchor), textPos: m(o.textPos) }
    case 'arrow':
      return { ...o, a: m(o.a), b: m(o.b) }
    case 'magnifier':
      return {
        ...o,
        source: { ...o.source, x: o.source.x + dx, y: o.source.y + dy },
        view: { ...o.view, x: o.view.x + dx, y: o.view.y + dy },
      }
    case 'overviewBox':
      return { ...o, rect: { ...o.rect, x: o.rect.x + dx, y: o.rect.y + dy } }
    default:
      return o
  }
}

function pointNearObject(pt: SceneVec2, o: SceneDrawingObject, tol: number) {
  switch (o.type) {
    case 'dimension':
    case 'arrow':
      return distToSegment(pt, o.a, o.b) < tol
    case 'text':
      return Math.hypot(pt.x - o.position.x, pt.y - o.position.y) < 24
    case 'callout':
      return distToSegment(pt, o.anchor, o.textPos) < tol || Math.hypot(pt.x - o.textPos.x, pt.y - o.textPos.y) < 20
    case 'magnifier':
      return (
        inRect(pt, o.source) ||
        inRect(pt, o.view)
      )
    case 'overviewBox':
      return inRect(pt, o.rect)
    case 'continuousDimension':
      for (let i = 0; i < o.points.length - 1; i++) {
        if (distToSegment(pt, o.points[i], o.points[i + 1]) < tol) return true
      }
      return false
    default:
      return false
  }
}

function inRect(p: SceneVec2, r: { x: number; y: number; width: number; height: number }) {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height
}

function distToSegment(p: SceneVec2, a: SceneVec2, b: SceneVec2) {
  const vx = b.x - a.x
  const vy = b.y - a.y
  const len2 = vx * vx + vy * vy || 1
  let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy))
}
