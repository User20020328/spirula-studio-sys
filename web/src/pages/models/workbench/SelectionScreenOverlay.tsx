import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { DemoSplatDocument } from '@/domain/workbench/demoSplatDocument'
import {
  projectPointsNormalized,
  selectByBrush,
  selectByLasso,
  selectByPolygon,
  selectByRect,
  type NormalizedRect,
  type ScreenPoint,
} from '@/domain/workbench/selection/screenSelect'
import { useEditSessionStore } from '@/store/useEditSessionStore'
import type { CleanCropTab, WorkbenchTool } from '@/pages/models/workbench/types'
import { isRegionSelectionViewportActive } from '@/pages/models/workbench/regionSelectionActive'

interface Props {
  doc: DemoSplatDocument
  tool: WorkbenchTool
  mode: 'view' | 'edit'
  cleanTab: CleanCropTab
  containerRef: React.RefObject<HTMLDivElement | null>
  getCamera: () => THREE.Camera | null
}

export function SelectionScreenOverlay({ doc, tool, mode, cleanTab, containerRef, getCamera }: Props) {
  const selectSubTool = useEditSessionStore((s) => s.selectSubTool)
  const brushRadius = useEditSessionStore((s) => s.brushRadius)
  const pickVisibleOnly = useEditSessionStore((s) => s.pickVisibleOnly)
  const selectIndices = useEditSessionStore((s) => s.selectIndices)
  const placement = useEditSessionStore((s) => s.doc?.placement)
  const deleted = useEditSessionStore((s) => s.doc?.deleted)
  const polygonDraft = useEditSessionStore((s) => s.polygonDraft)
  const lassoDraft = useEditSessionStore((s) => s.lassoDraft)

  const dragRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [draftRect, setDraftRect] = useState<NormalizedRect | null>(null)
  const [altHeld, setAltHeld] = useState(false)

  const enabled = isRegionSelectionViewportActive(mode, tool, cleanTab, selectSubTool)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltHeld(e.type === 'keydown')
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [])

  const toNdc = useCallback(
    (clientX: number, clientY: number) => {
      const el = containerRef.current
      if (!el) return { x: 0, y: 0 }
      const rect = el.getBoundingClientRect()
      return {
        x: ((clientX - rect.left) / rect.width) * 2 - 1,
        y: -((clientY - rect.top) / rect.height) * 2 + 1,
      }
    },
    [containerRef],
  )

  const projectAll = useCallback(() => {
    const camera = getCamera()
    if (!camera) return []
    const m = placement
    return projectPointsNormalized(
      doc.points,
      (p) => {
        const v = new THREE.Vector3(
          p.x * (m?.scale ?? 1) + (m?.tx ?? 0),
          p.y * (m?.scale ?? 1) + (m?.ty ?? 0),
          p.z * (m?.scale ?? 1) + (m?.tz ?? 0),
        )
        v.project(camera)
        return { x: v.x, y: v.y, z: v.z }
      },
      deleted,
    )
  }, [getCamera, placement, doc.points, deleted])

  useEffect(() => {
    const el = containerRef.current
    if (!el || !enabled) return

    const onDown = (e: PointerEvent) => {
      if (e.altKey || e.button !== 0) return

      e.preventDefault()
      e.stopPropagation()

      const state = useEditSessionStore.getState()
      const subTool = state.selectSubTool
      const ndc = toNdc(e.clientX, e.clientY)

      if (subTool === 'brush') {
        const projected = projectAll()
        const picked = selectByBrush(projected, ndc, brushRadius / el.clientWidth)
        const modeCombine = e.shiftKey ? 'add' : state.combineMode
        selectIndices(picked, modeCombine)
        return
      }
      if (subTool === 'polygon' || subTool === 'lasso') {
        const pts = subTool === 'polygon' ? [...state.polygonDraft] : [...state.lassoDraft]
        pts.push(ndc)
        if (subTool === 'polygon') state.setPolygonDraft(pts)
        else state.setLassoDraft(pts)
        return
      }
      dragRef.current = { x0: ndc.x, y0: ndc.y, x1: ndc.x, y1: ndc.y }
      setDraftRect({ x1: ndc.x, y1: ndc.y, x2: ndc.x, y2: ndc.y })
    }

    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return
      const ndc = toNdc(e.clientX, e.clientY)
      dragRef.current.x1 = ndc.x
      dragRef.current.y1 = ndc.y
      setDraftRect({
        x1: dragRef.current.x0,
        y1: dragRef.current.y0,
        x2: ndc.x,
        y2: ndc.y,
      })
    }

    const onUp = (e: PointerEvent) => {
      if (!dragRef.current) return
      const ndc = toNdc(e.clientX, e.clientY)
      const rect: NormalizedRect = {
        x1: dragRef.current.x0,
        y1: dragRef.current.y0,
        x2: ndc.x,
        y2: ndc.y,
      }
      dragRef.current = null
      setDraftRect(null)
      const state = useEditSessionStore.getState()
      const subTool = state.selectSubTool
      const projected = projectAll()
      const shape = subTool === 'ellipse' ? 'ellipse' : 'rect'
      const picked = selectByRect(projected, rect, shape, pickVisibleOnly)
      const modeCombine = e.shiftKey ? 'add' : state.combineMode
      selectIndices(picked, modeCombine)
    }

    const onDblClick = (e: MouseEvent) => {
      const state = useEditSessionStore.getState()
      if (state.selectSubTool !== 'polygon') return
      e.preventDefault()
      e.stopPropagation()
      const poly = state.polygonDraft
      if (poly.length < 3) return
      const picked = selectByPolygon(projectAll(), poly)
      selectIndices(picked, state.combineMode)
      state.setPolygonDraft([])
    }

    el.addEventListener('pointerdown', onDown, { capture: true })
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    el.addEventListener('dblclick', onDblClick, { capture: true })

    return () => {
      el.removeEventListener('pointerdown', onDown, { capture: true })
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      el.removeEventListener('dblclick', onDblClick, { capture: true })
    }
  }, [
    enabled,
    brushRadius,
    pickVisibleOnly,
    selectIndices,
    containerRef,
    projectAll,
    toNdc,
  ])

  if (!enabled || !containerRef.current) return null

  const el = containerRef.current
  const w = el.clientWidth
  const h = el.clientHeight
  const toPx = (nx: number, ny: number) => ({
    left: ((nx + 1) / 2) * w,
    top: ((1 - ny) / 2) * h,
  })

  const draftPoints = selectSubTool === 'polygon' ? polygonDraft : selectSubTool === 'lasso' ? lassoDraft : []

  return (
    <div
      className="no-print"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: altHeld ? 'none' : 'auto',
        zIndex: 4,
        cursor: altHeld ? 'default' : 'crosshair',
        touchAction: 'none',
      }}
      onWheel={(e) => {
        const canvas = el.querySelector('canvas')
        if (canvas) canvas.dispatchEvent(new WheelEvent('wheel', e.nativeEvent))
      }}
    >
      {draftRect ? (
        (() => {
          const p1 = toPx(draftRect.x1, draftRect.y1)
          const p2 = toPx(draftRect.x2, draftRect.y2)
          const left = Math.min(p1.left, p2.left)
          const top = Math.min(p1.top, p2.top)
          const width = Math.abs(p2.left - p1.left)
          const height = Math.abs(p2.top - p1.top)
          return (
            <div
              style={{
                position: 'absolute',
                left,
                top,
                width,
                height,
                border: '1px dashed #3185FF',
                background: 'rgba(49,133,255,0.12)',
                borderRadius: selectSubTool === 'ellipse' ? '50%' : 0,
                pointerEvents: 'none',
              }}
            />
          )
        })()
      ) : null}
      {draftPoints.length > 0
        ? draftPoints.map((p, i) => {
            const px = toPx(p.x, p.y)
            return (
              <div
                key={`${p.x}-${p.y}-${i}`}
                style={{
                  position: 'absolute',
                  left: px.left - 3,
                  top: px.top - 3,
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#3185FF',
                  pointerEvents: 'none',
                }}
              />
            )
          })
        : null}
    </div>
  )
}

export function finishLassoSelection(doc: DemoSplatDocument, getCamera: () => THREE.Camera | null, lasso: ScreenPoint[]) {
  const camera = getCamera()
  if (!camera || lasso.length < 3) return
  const placement = useEditSessionStore.getState().doc?.placement
  const deleted = useEditSessionStore.getState().doc?.deleted
  const projected = projectPointsNormalized(doc.points, (p) => {
    const v = new THREE.Vector3(
      p.x * (placement?.scale ?? 1) + (placement?.tx ?? 0),
      p.y * (placement?.scale ?? 1) + (placement?.ty ?? 0),
      p.z * (placement?.scale ?? 1) + (placement?.tz ?? 0),
    )
    v.project(camera)
    return { x: v.x, y: v.y, z: v.z }
  }, deleted)
  const picked = selectByLasso(projected, lasso)
  useEditSessionStore.getState().selectIndices(picked)
  useEditSessionStore.getState().setLassoDraft([])
}