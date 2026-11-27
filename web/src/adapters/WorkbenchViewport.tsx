import { Button, Space, Tag } from 'antd'
import { RotateCcw } from 'lucide-react'
import { Html, Line, TransformControls } from '@react-three/drei'
import { WorkbenchViewportOrbitControls } from '@/adapters/WorkbenchViewportOrbitControls'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { DemoSplatDocument } from '@/domain/workbench/demoSplatDocument'
import { positionsArray } from '@/domain/workbench/demoSplatDocument'
import { pickNearestPoint } from '@/domain/workbench/pickNearestPoint'
import {
  CAMERA_PRESETS,
  useWorkbenchViewStore,
} from '@/store/useWorkbenchViewStore'
import { useEditSessionStore } from '@/store/useEditSessionStore'
import { useWorkbenchSessionStore } from '@/store/useWorkbenchSessionStore'
import type { CleanCropTab, WorkbenchTool } from '@/pages/models/workbench/types'
import { isRegionSelectionViewportActive } from '@/pages/models/workbench/regionSelectionActive'
import type { Annotation, Vec3 } from '@/services/types'
import { useVehicleRecognitionStore, vehicleLabelAt } from '@/store/useVehicleRecognitionStore'
import { useWorkbenchTransformStore, type TransformGizmoMode } from '@/store/useWorkbenchTransformStore'
import { selectedCount } from '@/domain/workbench/editOps'

interface Props {
  doc: DemoSplatDocument
  tool: WorkbenchTool
  mode: 'view' | 'edit'
  cleanTab: CleanCropTab
  onFps?: (fps: number) => void
  onPickPoint?: (p: Vec3) => void
  glCanvasRef?: React.MutableRefObject<HTMLCanvasElement | null>
  cameraRef?: React.MutableRefObject<THREE.Camera | null>
}

function SceneTransformGizmo({
  object,
  mode,
  enabled,
}: {
  object: THREE.Object3D | null
  mode: TransformGizmoMode
  enabled: boolean
}) {
  const controls = useThree((s) => s.controls) as { enabled?: boolean } | null
  const tcRef = useRef<THREE.Object3D | null>(null)

  useEffect(() => {
    const tc = tcRef.current as unknown as { addEventListener: (e: string, fn: (ev: { value: boolean }) => void) => void; removeEventListener: (e: string, fn: (ev: { value: boolean }) => void) => void }
    if (!tc || !controls) return
    const onDragging = (e: { value: boolean }) => {
      if (controls) controls.enabled = !e.value
    }
    tc.addEventListener('dragging-changed', onDragging)
    return () => tc.removeEventListener('dragging-changed', onDragging)
  }, [controls, object])

  useEffect(() => {
    const tc = tcRef.current as unknown as { addEventListener: (e: string, fn: () => void) => void; removeEventListener: (e: string, fn: () => void) => void } | null
    if (!tc) return
    const onChange = () => {
      const g = object
      const p = useEditSessionStore.getState().doc?.placement
      if (!g || !p) return
      useEditSessionStore.getState().setPlacement({
        ...p,
        tx: g.position.x,
        ty: g.position.y,
        tz: g.position.z,
        rx: g.rotation.x,
        ry: g.rotation.y,
        rz: g.rotation.z,
        scale: g.scale.x,
      })
    }
    tc.addEventListener('objectChange', onChange)
    return () => tc.removeEventListener('objectChange', onChange)
  }, [object])

  if (!enabled || !object) return null
  return (
    <TransformControls
      ref={tcRef as never}
      object={object}
      mode={mode}
      size={0.9}
    />
  )
}

function ScenePoints({
  doc,
  transformGizmo,
}: {
  doc: DemoSplatDocument
  transformGizmo?: { enabled: boolean; mode: TransformGizmoMode }
}) {
  const editDoc = useEditSessionStore((s) => s.doc)
  const previewMask = useEditSessionStore((s) => s.previewDeleteMask)
  const floaterMask = useEditSessionStore((s) => s.floaterCandidate)
  const showPc = useWorkbenchViewStore((s) => s.layerVisibility.pointCloud)
  const groupRef = useRef<THREE.Group | null>(null)
  const [gizmoObject, setGizmoObject] = useState<THREE.Object3D | null>(null)
  const positions = useMemo(() => positionsArray(doc), [doc])
  const selectedN = editDoc ? selectedCount(editDoc.selection) : 0
  const colors = useMemo(() => {
    const arr = new Float32Array(doc.previewCount * 3)
    const sel = editDoc?.selection
    const del = editDoc?.deleted
    const hid = editDoc?.hidden
    for (let i = 0; i < doc.previewCount; i++) {
      if (previewMask?.[i]) {
        arr[i * 3] = 0.95
        arr[i * 3 + 1] = 0.25
        arr[i * 3 + 2] = 0.2
        continue
      }
      if (floaterMask?.[i]) {
        arr[i * 3] = 1
        arr[i * 3 + 1] = 0.55
        arr[i * 3 + 2] = 0.1
        continue
      }
      if (del?.[i]) {
        arr[i * 3] = 0.2
        arr[i * 3 + 1] = 0.2
        arr[i * 3 + 2] = 0.2
      } else if (sel?.[i]) {
        arr[i * 3] = 1
        arr[i * 3 + 1] = 0.98
        arr[i * 3 + 2] = 0.05
      } else if (hid?.[i]) {
        arr[i * 3] = 0.15
        arr[i * 3 + 1] = 0.2
        arr[i * 3 + 2] = 0.25
      } else {
        arr[i * 3] = 0.21
        arr[i * 3 + 1] = 0.84
        arr[i * 3 + 2] = 0.9
      }
    }
    return arr
  }, [doc, editDoc?.selection, editDoc?.deleted, editDoc?.hidden, previewMask, floaterMask])

  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return g
  }, [positions, colors])

  useEffect(() => () => geom.dispose(), [geom])

  const placement = editDoc?.placement
  useLayoutEffect(() => {
    const g = groupRef.current
    if (!g || !placement) return
    g.position.set(placement.tx, placement.ty, placement.tz)
    g.rotation.set(placement.rx, placement.ry, placement.rz)
    g.scale.setScalar(placement.scale)
  }, [placement])

  if (!showPc) return null
  const pointSize = selectedN > 0 ? 0.085 : 0.05
  return (
    <>
      <group
        ref={(el) => {
          groupRef.current = el
          setGizmoObject(el)
        }}
        position={[placement?.tx ?? 0, placement?.ty ?? 0, placement?.tz ?? 0]}
        rotation={[placement?.rx ?? 0, placement?.ry ?? 0, placement?.rz ?? 0]}
        scale={placement?.scale ?? 1}
      >
        <points geometry={geom} frustumCulled={false}>
          <pointsMaterial size={pointSize} vertexColors sizeAttenuation depthWrite={false} transparent opacity={0.95} />
        </points>
      </group>
      <SceneTransformGizmo
        object={gizmoObject}
        mode={transformGizmo?.mode ?? 'translate'}
        enabled={Boolean(transformGizmo?.enabled && gizmoObject)}
      />
    </>
  )
}

function OverlayPick({
  doc,
  tool,
  mode,
  onPickPoint,
}: {
  doc: DemoSplatDocument
  tool: WorkbenchTool
  mode: 'view' | 'edit'
  onPickPoint?: (p: Vec3) => void
}) {
  const { camera, gl } = useThree()
  const pickVisibleOnly = useEditSessionStore((s) => s.pickVisibleOnly)
  const pickRadiusCenter = useEditSessionStore((s) => s.pickRadiusCenter)
  const editDoc = useEditSessionStore((s) => s.doc)

  useEffect(() => {
    const handler = (ev: PointerEvent) => {
      if (ev.altKey && (tool === 'measure' || tool === 'clean')) return
      const pickTools: WorkbenchTool[] = mode === 'view' ? ['measure', 'annotate'] : ['measure', 'annotate', 'clean']
      if (!pickTools.includes(tool)) return
      if (tool === 'clean' && mode !== 'edit') return
      if (tool === 'clean' && !pickRadiusCenter) return

      const rect = gl.domElement.getBoundingClientRect()
      const x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
      const y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
      const ndc = new THREE.Vector3(x, y, 0.5)
      ndc.unproject(camera)
      const origin = { x: camera.position.x, y: camera.position.y, z: camera.position.z }
      const dir = {
        x: ndc.x - camera.position.x,
        y: ndc.y - camera.position.y,
        z: ndc.z - camera.position.z,
      }
      const idx = pickNearestPoint(
        doc.points,
        origin,
        dir,
        0.4,
        pickVisibleOnly,
        editDoc?.deleted,
      )
      if (idx == null) return
      const p = doc.points[idx]
      const world: Vec3 = {
        x: p.x + (editDoc?.placement.tx ?? 0),
        y: p.y + (editDoc?.placement.ty ?? 0),
        z: p.z + (editDoc?.placement.tz ?? 0),
      }
      if (pickRadiusCenter && tool === 'clean') {
        useEditSessionStore.getState().setRadiusClipParams({ center: world })
        useEditSessionStore.getState().setPickRadiusCenter(false)
        return
      }
      onPickPoint?.(world)
    }
    gl.domElement.addEventListener('pointerdown', handler)
    return () => gl.domElement.removeEventListener('pointerdown', handler)
  }, [tool, mode, camera, gl, doc, onPickPoint, pickVisibleOnly, editDoc, pickRadiusCenter])

  return null
}

function MeasurementOverlay() {
  const show = useWorkbenchViewStore((s) => s.layerVisibility.measurements)
  const measurements = useWorkbenchSessionStore((s) => s.measurements)
  if (!show) return null
  return (
    <>
      {measurements.map((m) => (
        <Line
          key={m.id}
          points={[
            [m.pointA.x, m.pointA.y, m.pointA.z],
            [m.pointB.x, m.pointB.y, m.pointB.z],
          ]}
          color={m.needsReview ? '#f2706d' : '#3185FF'}
          lineWidth={2}
        />
      ))}
    </>
  )
}

function AnnotationOverlay({ annotations }: { annotations: Annotation[] }) {
  const show = useWorkbenchViewStore((s) => s.layerVisibility.annotations)
  if (!show) return null
  return (
    <>
      {annotations
        .filter((a) => a.visible !== false)
        .map((a) => (
          <mesh key={a.id} position={[a.position.x, a.position.y, a.position.z]}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshBasicMaterial color={a.color ?? '#3185FF'} />
          </mesh>
        ))}
    </>
  )
}

function CameraSync() {
  const cameraVersion = useWorkbenchViewStore((s) => s.cameraVersion)
  const lastPreset = useWorkbenchViewStore((s) => s.lastPreset)
  const { camera } = useThree()
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null

  useEffect(() => {
    const preset = CAMERA_PRESETS[lastPreset] ?? CAMERA_PRESETS.reset
    camera.position.set(...preset.position)
    if (controls?.target) {
      controls.target.set(...preset.target)
      controls.update?.()
    }
  }, [cameraVersion, lastPreset, camera, controls])

  return null
}

function FpsReporter({ onFps }: { onFps?: (fps: number) => void }) {
  const frames = useRef(0)
  const last = useRef(performance.now())
  useFrame(() => {
    frames.current += 1
    const now = performance.now()
    if (now - last.current >= 1000) {
      onFps?.(frames.current)
      frames.current = 0
      last.current = now
    }
  })
  return null
}

function VehicleMarkers() {
  const show = useWorkbenchViewStore((s) => s.layerVisibility.vehicles)
  const labelsVisible = useVehicleRecognitionStore((s) => s.labelsVisible)
  const records = useVehicleRecognitionStore((s) => s.records)
  if (!show || !labelsVisible) return null
  return (
    <>
      {records.map((r) => {
        const pos = vehicleLabelAt(r)
        if (!pos) return null
        return (
          <Html key={r.id} position={[pos.x, pos.y + 0.15, pos.z]} center>
            <div style={{ background: 'rgba(8,15,31,0.9)', border: '1px solid #3185FF', color: '#edf3ff', fontSize: 10, padding: '2px 5px', whiteSpace: 'nowrap' }}>
              {r.color} {r.vehicleType} {r.plateText}
            </div>
          </Html>
        )
      })}
    </>
  )
}

function CameraBridge({ cameraRef }: { cameraRef?: React.MutableRefObject<THREE.Camera | null> }) {
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    if (cameraRef) cameraRef.current = camera
  }, [camera, cameraRef])
  return null
}

function CaptureGlRef({ glCanvasRef }: { glCanvasRef?: React.MutableRefObject<HTMLCanvasElement | null> }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    if (glCanvasRef) glCanvasRef.current = gl.domElement
  }, [gl, glCanvasRef])
  return null
}

function RadiusClipMarker() {
  const center = useEditSessionStore((s) => s.radiusClipParams.center)
  const radius = useEditSessionStore((s) => s.radiusClipParams.radius)
  return (
    <>
      <mesh position={[center.x, center.y, center.z]}>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshBasicMaterial color="#f2b84b" />
      </mesh>
      <mesh position={[center.x, center.y, center.z]}>
        <sphereGeometry args={[radius, 24, 24]} />
        <meshBasicMaterial color="#3185FF" wireframe transparent opacity={0.35} />
      </mesh>
    </>
  )
}

export function WorkbenchViewport({ doc, tool, mode, cleanTab, onFps, onPickPoint, glCanvasRef, cameraRef }: Props) {
  const selectSubTool = useEditSessionStore((s) => s.selectSubTool)
  const regionSelectLock = isRegionSelectionViewportActive(mode, tool, cleanTab, selectSubTool)
  const gizmoMode = useWorkbenchTransformStore((s) => s.gizmoMode)
  const transformGizmo = tool === 'transform' && mode === 'edit' ? { enabled: true, mode: gizmoMode } : undefined
  const layers = useWorkbenchViewStore((s) => s.layerVisibility)
  const display = useWorkbenchViewStore((s) => s.displaySettings)
  const projection = useWorkbenchViewStore((s) => s.projection)
  const applyPreset = useWorkbenchViewStore((s) => s.applyPreset)
  const calibration = useWorkbenchSessionStore((s) => s.calibration)
  const annotations = useWorkbenchSessionStore((s) => s.annotations)

  return (
    <div className="workbench-viewport workbench-grid-bg" style={{ position: 'absolute', inset: 0 }}>
      <Space wrap className="no-print" style={{ position: 'absolute', top: 12, left: 12, zIndex: 2 }}>
        <Tag>{doc.previewCount.toLocaleString()} 预览点 / 声明 {doc.declaredCount.toLocaleString()}</Tag>
        <Tag color={calibration ? 'success' : 'default'}>
          {calibration ? `已标定 · 会话级` : '未标定'}
        </Tag>
      </Space>
      <Space wrap className="no-print" style={{ position: 'absolute', top: 12, right: 12, zIndex: 2 }}>
        <Button size="small" icon={<RotateCcw size={14} />} onClick={() => applyPreset('reset')}>
          复位
        </Button>
        <Button size="small" onClick={() => applyPreset('top')}>
          顶视
        </Button>
        <Button size="small" onClick={() => applyPreset('front')}>
          前视
        </Button>
        <Button size="small" onClick={() => applyPreset('side')}>
          侧视
        </Button>
        <Button size="small" type={projection === 'perspective' ? 'primary' : 'default'} onClick={() => useWorkbenchViewStore.getState().setProjection('perspective')}>
          透视
        </Button>
        <Button size="small" type={projection === 'orthographic' ? 'primary' : 'default'} onClick={() => useWorkbenchViewStore.getState().setProjection('orthographic')}>
          正交
        </Button>
      </Space>
      <Canvas
        style={{ display: 'block', width: '100%', height: '100%' }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        dpr={[1, Math.min(2, window.devicePixelRatio || 1)]}
        camera={{ position: [4, 3, 6], fov: 55, near: 0.1, far: 200 }}
        onCreated={({ gl }) => {
          gl.setClearColor(display.background)
        }}
      >
        <color attach="background" args={[display.background]} />
        <WorkbenchViewportOrbitControls regionSelectLock={regionSelectLock} />
        <ambientLight intensity={0.65 * display.exposure} />
        <directionalLight position={[5, 8, 3]} intensity={1.2 * display.exposure} />
        {layers.grid ? <gridHelper args={[20, 20, '#3185FF', '#172740']} position={[0, 0, 0]} /> : null}
        {layers.axes ? <axesHelper args={[2]} /> : null}
        <ScenePoints doc={doc} transformGizmo={transformGizmo} />
        <RadiusClipMarker />
        <MeasurementOverlay />
        <AnnotationOverlay annotations={annotations} />
        <VehicleMarkers />
        <OverlayPick doc={doc} tool={tool} mode={mode} onPickPoint={onPickPoint} />
        <CameraSync />
        <CameraBridge cameraRef={cameraRef} />
        <FpsReporter onFps={onFps} />
        <CaptureGlRef glCanvasRef={glCanvasRef} />
      </Canvas>
    </div>
  )
}

export function applyCameraPreset(preset: 'top' | 'front' | 'side' | 'reset') {
  useWorkbenchViewStore.setState((s) => ({ cameraVersion: s.cameraVersion + 1 }))
  const p = CAMERA_PRESETS[preset]
  return p
}