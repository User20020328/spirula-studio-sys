import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { applyCalibration } from '@/domain/drawing/calibration'
import {
  hitTestObject,
  isObjectEditable,
  newDrawingId,
  pointerAngleAboutObject,
  resizeByHandle,
  rotateByHandle,
  screenToCanvas,
  cloneObject,
  setLineEndpoint,
  setPolylineVertex,
  type ResizeHandle,
} from '@/domain/drawing/geometry'
import { defaultSymbolDisplaySize, getGbtSymbol } from '@/domain/drawing/gbtSymbolCatalog'
import { layerIdForSymbolUiCategory } from '@/domain/drawing/layerMapping'
import { DEFAULT_PAPER_LINE_WIDTH_B_MM } from '@/domain/drawing/lineStyles'
import { DEFAULT_STYLE, type DrawingObject, type DrawingStyle, type Vec2 } from '@/domain/drawing/types'
import { useDrawingSessionStore } from '@/store/useDrawingSessionStore'
import { DrawingObjectView } from '@/pages/reports/drawing/DrawingObjectViews'
import { SelectionOverlay, type SelectionInteraction } from '@/pages/reports/drawing/SelectionOverlay'
import { getBlob } from '@/services/persistence/blobStore'

type DragMode =
  | { kind: 'pan'; origin: Vec2 }
  | { kind: 'move'; ids: string[]; origin: Vec2; starts: Record<string, Vec2> }
  | {
      kind: 'resize'
      id: string
      handle: ResizeHandle
      snapshot: DrawingObject
    }
  | {
      kind: 'rotate'
      id: string
      snapshot: DrawingObject
      startAngle: number
      startPointerAngle: number
    }
  | { kind: 'line-endpoint'; id: string; endpoint: 0 | 1; snapshot: DrawingObject }
  | { kind: 'poly-vertex'; id: string; index: number; snapshot: DrawingObject }

export function DrawingCanvas() {
  const svgRef = useRef<SVGSVGElement>(null)
  const {
    doc,
    tool,
    selectedIds,
    pan,
    zoom,
    showGrid,
    snap,
    pendingSymbolId,
    defaultLineStyleCode,
    lineDrawMode,
    activeLayerId,
    commit,
    setSelected,
    setView,
    setPendingSymbol,
  } = useDrawingSessionStore()

  const styleWithLine = (extra?: Partial<DrawingStyle>): DrawingStyle => ({
    ...DEFAULT_STYLE,
    lineStyleCode: defaultLineStyleCode,
    ...extra,
  })

  const [draftStart, setDraftStart] = useState<Vec2 | null>(null)
  const [draftCurrent, setDraftCurrent] = useState<Vec2 | null>(null)
  const [polyPoints, setPolyPoints] = useState<Vec2[]>([])
  const [drag, setDrag] = useState<DragMode | null>(null)
  const [spacePan, setSpacePan] = useState(false)
  const [bgUrl, setBgUrl] = useState<string>()
  const [calibratePts, setCalibratePts] = useState<Vec2[]>([])

  useEffect(() => {
    if (!doc?.background.imageAssetId) {
      setBgUrl(undefined)
      return
    }
    let url: string | undefined
    void getBlob(doc.background.imageAssetId).then((blob) => {
      if (blob) {
        url = URL.createObjectURL(blob)
        setBgUrl(url)
      }
    })
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc?.background.imageAssetId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) return

      if (e.code === 'Space') {
        e.preventDefault()
        setSpacePan(e.type === 'keydown')
      }
      if (e.type !== 'keydown') return

      const st = useDrawingSessionStore.getState()
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        st.undo()
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault()
        st.redo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        if (!st.doc || !st.selectedIds.length) return
        const clones = st.doc.objects
          .filter((o) => st.selectedIds.includes(o.id) && isObjectEditable(o, st.doc!.layers))
          .map((o) => cloneObject(o))
        for (const c of clones) st.commit({ type: 'addObject', object: c })
        st.setSelected(clones.map((c) => c.id))
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!st.selectedIds.length || !st.doc) return
        e.preventDefault()
        const ids = st.selectedIds.filter((id) => {
          const o = st.doc!.objects.find((x) => x.id === id)
          return o && isObjectEditable(o, st.doc!.layers)
        })
        if (!ids.length) return
        st.commit({ type: 'removeObjects', ids })
        st.setSelected([])
      } else if (e.key === 'Escape') {
        setDraftStart(null)
        setDraftCurrent(null)
        setPolyPoints([])
        setCalibratePts([])
        st.setSelected([])
        st.setTool('select')
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [])

  if (!doc) return null

  const snapPt = (p: Vec2): Vec2 => {
    if (!snap) return p
    const g = 10
    return { x: Math.round(p.x / g) * g, y: Math.round(p.y / g) * g }
  }

  const toLocal = (e: ReactPointerEvent) => {
    if (!svgRef.current) return { x: 0, y: 0 }
    return snapPt(screenToCanvas(e.clientX, e.clientY, svgRef.current, pan, zoom))
  }

  const replaceObjectLive = (id: string, next: DrawingObject) => {
    const { replaceDoc } = useDrawingSessionStore.getState()
    if (!doc) return
    replaceDoc(
      {
        ...doc,
        objects: doc.objects.map((o) => (o.id === id ? next : o)),
      },
      true,
    )
  }

  const commitObjectChange = (id: string, snapshot: DrawingObject, final: DrawingObject) => {
    const st = useDrawingSessionStore.getState()
    const cur = st.doc
    if (!cur) return
    // restore snapshot then commit final for undo
    st.replaceDoc(
      {
        ...cur,
        objects: cur.objects.map((o) => (o.id === id ? snapshot : o)),
      },
      true,
    )
    const { id: _id, type: _type, ...rest } = final
    void _id
    void _type
    st.commit({ type: 'updateObject', id, patch: rest as Partial<DrawingObject> })
  }

  const onSelectionInteract = (e: ReactPointerEvent, interaction: SelectionInteraction) => {
    const id = selectedIds[0]
    const obj = doc.objects.find((o) => o.id === id)
    if (!obj || !isObjectEditable(obj, doc.layers)) return
    const pt = toLocal(e)
    if (interaction.kind === 'resize') {
      setDrag({ kind: 'resize', id, handle: interaction.handle, snapshot: structuredClone(obj) })
    } else if (interaction.kind === 'rotate') {
      setDrag({
        kind: 'rotate',
        id,
        snapshot: structuredClone(obj),
        startAngle: obj.transform.rotation,
        startPointerAngle: pointerAngleAboutObject(obj, pt),
      })
    } else if (interaction.kind === 'line-endpoint') {
      setDrag({ kind: 'line-endpoint', id, endpoint: interaction.endpoint, snapshot: structuredClone(obj) })
    } else if (interaction.kind === 'poly-vertex') {
      setDrag({ kind: 'poly-vertex', id, index: interaction.index, snapshot: structuredClone(obj) })
    }
  }

  const onPointerDownBg = (e: ReactPointerEvent) => {
    if (e.button !== 0) return
    const pt = toLocal(e)
    const effectiveTool = spacePan ? 'pan' : tool

    if (effectiveTool === 'pan') {
      setDrag({ kind: 'pan', origin: { x: e.clientX - pan.x, y: e.clientY - pan.y } })
      return
    }

    if (effectiveTool === 'select') {
      const hit = [...doc.objects].reverse().find((o) => {
        const layer = doc.layers.find((l) => l.id === o.layerId)
        if (!layer?.visible) return false
        return hitTestObject(o, pt)
      })
      if (hit) {
        setSelected([hit.id])
        if (isObjectEditable(hit, doc.layers)) {
          setDrag({
            kind: 'move',
            ids: [hit.id],
            origin: pt,
            starts: { [hit.id]: { x: hit.transform.x, y: hit.transform.y } },
          })
        }
      } else {
        setSelected([])
      }
      return
    }

    if (effectiveTool === 'symbol' && pendingSymbolId) {
      const meta = getGbtSymbol(pendingSymbolId)
      const size = meta ? defaultSymbolDisplaySize(meta, 96) : { width: 80, height: 80 }
      const layerId = meta ? layerIdForSymbolUiCategory(meta.uiCategory) : activeLayerId
      const obj: DrawingObject = {
        id: newDrawingId('symbol'),
        type: 'symbol',
        layerId,
        symbolId: pendingSymbolId,
        width: size.width,
        height: size.height,
        transform: { x: pt.x, y: pt.y, rotation: 0, scaleX: 1, scaleY: 1 },
        style: styleWithLine({ fill: 'none', stroke: 'none' }),
      }
      commit({ type: 'addObject', object: obj })
      setSelected([obj.id])
      setPendingSymbol(undefined)
      useDrawingSessionStore.getState().setTool('select')
      return
    }

    if (effectiveTool === 'text') {
      const text = window.prompt('输入文字', '标注')
      if (!text) return
      const obj: DrawingObject = {
        id: newDrawingId('text'),
        type: 'text',
        layerId: 'layer-anno',
        text,
        transform: { x: pt.x, y: pt.y, rotation: 0, scaleX: 1, scaleY: 1 },
        style: styleWithLine({ fill: 'none', lineStyleCode: undefined }),
      }
      commit({ type: 'addObject', object: obj })
      setSelected([obj.id])
      useDrawingSessionStore.getState().setTool('select')
      return
    }

    if (effectiveTool === 'linework' && lineDrawMode === 'polyline') {
      setPolyPoints((prev) => [...prev, pt])
      return
    }

    if (effectiveTool === 'dimension' && e.altKey) {
      const next = [...calibratePts, pt].slice(-2)
      setCalibratePts(next)
      if (next.length === 2) {
        const known = Number(window.prompt('两点之间的已知真实长度', '10') || '0')
        const unit = (window.prompt('单位 m/cm/mm', doc.calibration.unit) || 'm') as 'm' | 'cm' | 'mm'
        commit({
          type: 'setCalibration',
          calibration: applyCalibration(next[0], next[1], known, unit),
        })
        setCalibratePts([])
      }
      return
    }

    setDraftStart(pt)
    setDraftCurrent(pt)
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    if (drag?.kind === 'pan') {
      setView({ pan: { x: e.clientX - drag.origin.x, y: e.clientY - drag.origin.y } })
      return
    }
    const pt = toLocal(e)

    if (drag?.kind === 'move') {
      const dx = pt.x - drag.origin.x
      const dy = pt.y - drag.origin.y
      const { replaceDoc } = useDrawingSessionStore.getState()
      replaceDoc(
        {
          ...doc,
          objects: doc.objects.map((o) => {
            if (!drag.ids.includes(o.id)) return o
            const start = drag.starts[o.id]
            if (!start) return o
            return { ...o, transform: { ...o.transform, x: start.x + dx, y: start.y + dy } }
          }),
        },
        true,
      )
      return
    }

    if (drag?.kind === 'resize') {
      const next = resizeByHandle(drag.snapshot, drag.handle, pt)
      replaceObjectLive(drag.id, next)
      return
    }

    if (drag?.kind === 'rotate') {
      const next = rotateByHandle(drag.snapshot, pt, drag.startAngle, drag.startPointerAngle)
      replaceObjectLive(drag.id, next)
      return
    }

    if (drag?.kind === 'line-endpoint') {
      const next = setLineEndpoint(drag.snapshot, drag.endpoint, pt)
      replaceObjectLive(drag.id, next)
      return
    }

    if (drag?.kind === 'poly-vertex') {
      const next = setPolylineVertex(drag.snapshot, drag.index, pt)
      replaceObjectLive(drag.id, next)
      return
    }

    if (draftStart) setDraftCurrent(pt)
  }

  const onPointerUp = () => {
    if (drag?.kind === 'move') {
      const st = useDrawingSessionStore.getState()
      const cur = st.doc
      const id = drag.ids[0]
      const start = drag.starts[id]
      const obj = cur?.objects.find((o) => o.id === id)
      if (start && cur && obj && (obj.transform.x !== start.x || obj.transform.y !== start.y)) {
        const final = { ...obj.transform }
        st.replaceDoc(
          {
            ...cur,
            objects: cur.objects.map((o) =>
              o.id === id ? { ...o, transform: { ...o.transform, x: start.x, y: start.y } } : o,
            ),
          },
          true,
        )
        st.commit({ type: 'updateObject', id, patch: { transform: final } })
      }
    } else if (
      drag?.kind === 'resize' ||
      drag?.kind === 'rotate' ||
      drag?.kind === 'line-endpoint' ||
      drag?.kind === 'poly-vertex'
    ) {
      const st = useDrawingSessionStore.getState()
      const final = st.doc?.objects.find((o) => o.id === drag.id)
      if (final) commitObjectChange(drag.id, drag.snapshot, final)
    }

    if (
      draftStart &&
      draftCurrent &&
      tool !== 'select' &&
      tool !== 'pan' &&
      tool !== 'symbol' &&
      tool !== 'text' &&
      tool !== 'basemap' &&
      !(tool === 'linework' && lineDrawMode === 'polyline')
    ) {
      const dx = draftCurrent.x - draftStart.x
      const dy = draftCurrent.y - draftStart.y
      if (Math.hypot(dx, dy) > 3) {
        const lineCode = tool === 'dimension' ? 'B' : defaultLineStyleCode
        const layerForLine = tool === 'dimension' ? 'layer-anno' : activeLayerId || 'layer-road'
        const base = {
          id: newDrawingId(tool === 'linework' ? 'line' : tool),
          layerId: layerForLine,
          transform: { x: draftStart.x, y: draftStart.y, rotation: 0, scaleX: 1, scaleY: 1 },
          style: styleWithLine({ lineStyleCode: lineCode }),
        }
        let obj: DrawingObject | null = null
        if (tool === 'linework' && lineDrawMode === 'line') obj = { ...base, type: 'line', x2: dx, y2: dy }
        if (tool === 'arrow') obj = { ...base, type: 'arrow', x2: dx, y2: dy }
        if (tool === 'dimension') obj = { ...base, type: 'dimension', x2: dx, y2: dy }
        if (tool === 'rect')
          obj = { ...base, type: 'rect', width: dx, height: dy, style: styleWithLine({ lineStyleCode: undefined }) }
        if (tool === 'ellipse')
          obj = {
            ...base,
            type: 'ellipse',
            rx: Math.abs(dx) / 2,
            ry: Math.abs(dy) / 2,
            transform: { ...base.transform, x: draftStart.x + dx / 2, y: draftStart.y + dy / 2 },
            style: styleWithLine({ lineStyleCode: undefined }),
          }
        if (obj) {
          commit({ type: 'addObject', object: obj })
          setSelected([obj.id])
        }
      }
    }
    setDraftStart(null)
    setDraftCurrent(null)
    setDrag(null)
  }

  const finishPolyline = () => {
    if (polyPoints.length < 2) {
      setPolyPoints([])
      return
    }
    const origin = polyPoints[0]
    const obj: DrawingObject = {
      id: newDrawingId('polyline'),
      type: 'polyline',
      layerId: activeLayerId || 'layer-road',
      points: polyPoints.map((p) => ({ x: p.x - origin.x, y: p.y - origin.y })),
      transform: { x: origin.x, y: origin.y, rotation: 0, scaleX: 1, scaleY: 1 },
      style: styleWithLine(),
    }
    commit({ type: 'addObject', object: obj })
    setSelected([obj.id])
    setPolyPoints([])
    useDrawingSessionStore.getState().setTool('select')
  }

  const sortedLayers = [...doc.layers].sort((a, b) => a.order - b.order)
  const selectedObj = doc.objects.find((o) => o.id === selectedIds[0])
  const selectedLocked = selectedObj ? !isObjectEditable(selectedObj, doc.layers) : false

  return (
    <div
      style={{ flex: 1, minHeight: 0, minWidth: 0, background: '#1a2438', position: 'relative' }}
      onDoubleClick={finishPolyline}
    >
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        style={{ display: 'block', background: '#1a2438', touchAction: 'none' }}
        shapeRendering="geometricPrecision"
        onPointerDown={onPointerDownBg}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onWheel={(e) => {
          e.preventDefault()
          const next = Math.min(3, Math.max(0.25, zoom * (e.deltaY > 0 ? 0.9 : 1.1)))
          setView({ zoom: next })
        }}
      >
        <defs>
          <marker id="arrowHead" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="#111" />
          </marker>
        </defs>
        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
          <rect x={0} y={0} width={doc.width} height={doc.height} fill="#fff" />
          {showGrid || doc.background.kind === 'grid' ? (
            <g stroke="rgba(0,0,0,0.12)" strokeWidth={1}>
              {Array.from({ length: Math.ceil(doc.width / 20) + 1 }, (_, i) => (
                <line key={`vx${i}`} x1={i * 20} y1={0} x2={i * 20} y2={doc.height} />
              ))}
              {Array.from({ length: Math.ceil(doc.height / 20) + 1 }, (_, i) => (
                <line key={`hy${i}`} x1={0} y1={i * 20} x2={doc.width} y2={i * 20} />
              ))}
            </g>
          ) : null}
          {bgUrl ? (
            <image
              href={bgUrl}
              x={doc.background.offsetX}
              y={doc.background.offsetY}
              opacity={doc.background.opacity}
              transform={`scale(${doc.background.scale})`}
              style={{ pointerEvents: doc.background.locked ? 'none' : 'auto' }}
            />
          ) : null}
          {sortedLayers.map((layer) =>
            !layer.visible ? null : (
              <g key={layer.id} data-layer={layer.id}>
                {doc.objects
                  .filter((o) => o.layerId === layer.id)
                  .map((o) => (
                    <DrawingObjectView
                      key={o.id}
                      obj={o}
                      selected={false}
                      calibration={doc.calibration}
                      paperLineWidthBMm={doc.paperLineWidthBMm ?? DEFAULT_PAPER_LINE_WIDTH_B_MM}
                      onPointerDown={(ev, id) => {
                        if (tool !== 'select' && !spacePan) return
                        ev.stopPropagation()
                        const target = doc.objects.find((x) => x.id === id)
                        if (!target) return
                        const layerOf = doc.layers.find((l) => l.id === target.layerId)
                        if (!layerOf?.visible) return
                        setSelected([id])
                        if (!isObjectEditable(target, doc.layers)) return
                        setDrag({
                          kind: 'move',
                          ids: [id],
                          origin: toLocal(ev),
                          starts: { [id]: { x: target.transform.x, y: target.transform.y } },
                        })
                      }}
                    />
                  ))}
              </g>
            ),
          )}
          {selectedObj ? (
            <SelectionOverlay
              obj={selectedObj}
              zoom={zoom}
              locked={selectedLocked}
              onInteract={onSelectionInteract}
            />
          ) : null}
          {draftStart && draftCurrent ? (
            <line
              x1={draftStart.x}
              y1={draftStart.y}
              x2={draftCurrent.x}
              y2={draftCurrent.y}
              stroke="#3185ff"
              strokeDasharray="4 3"
              strokeLinecap="round"
              className="drawing-edit-chrome"
            />
          ) : null}
          {polyPoints.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={3} fill="#3185ff" className="drawing-edit-chrome" />
          ))}
        </g>
      </svg>
      {tool === 'linework' && lineDrawMode === 'polyline' ? (
        <div
          style={{ position: 'absolute', left: 12, bottom: 12, color: '#9aabc5', fontSize: 12 }}
          className="drawing-edit-chrome"
        >
          折线：单击加点，双击结束
        </div>
      ) : null}
      {tool === 'linework' && lineDrawMode === 'line' ? (
        <div
          style={{ position: 'absolute', left: 12, bottom: 12, color: '#9aabc5', fontSize: 12 }}
          className="drawing-edit-chrome"
        >
          直线：拖拽起点到终点
        </div>
      ) : null}
      {tool === 'dimension' ? (
        <div
          style={{ position: 'absolute', left: 12, bottom: 12, color: '#9aabc5', fontSize: 12 }}
          className="drawing-edit-chrome"
        >
          尺寸：拖拽两点；按住 Alt 点击两点进行比例校准
        </div>
      ) : null}
    </div>
  )
}
