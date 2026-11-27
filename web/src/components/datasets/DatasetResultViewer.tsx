import { Button, Slider, Space, Tag, Tooltip } from 'antd'
import { Maximize2, RotateCcw } from 'lucide-react'
import { OrbitControls } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { DatasetCameraPose, DatasetPreviewBundle } from '@/services/types'

interface Props {
  bundle: DatasetPreviewBundle
  loading?: boolean
  onRetry?: () => void
}

function SparsePoints({
  points,
  size,
  visible,
}: {
  points: Float32Array
  size: number
  visible: boolean
}) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(points, 3))
    return g
  }, [points])

  if (!visible) return null
  return (
    <points geometry={geom}>
      <pointsMaterial size={size} color="#36d6e7" sizeAttenuation depthWrite={false} />
    </points>
  )
}

function CameraFrusta({
  cameras,
  visible,
}: {
  cameras: DatasetCameraPose[]
  visible: boolean
}) {
  if (!visible) return null
  return (
    <>
      {cameras.map((c) => (
        <CameraFrustum key={c.id} camera={c} />
      ))}
    </>
  )
}

function CameraFrustum({ camera }: { camera: DatasetCameraPose }) {
  const lines = useMemo(() => {
    const [px, py, pz] = camera.position
    const [tx, ty, tz] = camera.target
    const dir = new THREE.Vector3(tx - px, ty - py, tz - pz).normalize()
    const tip = new THREE.Vector3(px, py, pz).add(dir.clone().multiplyScalar(0.8))
    const corners = [
      new THREE.Vector3(px, py, pz),
      tip.clone().add(new THREE.Vector3(0.15, 0.1, 0)),
      tip,
      tip.clone().add(new THREE.Vector3(-0.15, 0.1, 0)),
      new THREE.Vector3(px, py, pz),
    ]
    const arr = new Float32Array(corners.length * 3)
    corners.forEach((v, i) => {
      arr[i * 3] = v.x
      arr[i * 3 + 1] = v.y
      arr[i * 3 + 2] = v.z
    })
    return arr
  }, [camera])

  return (
    <line>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[lines, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#f2b84b" transparent opacity={0.85} />
    </line>
  )
}

function ViewControls({
  onReset,
  onView,
}: {
  onReset: () => void
  onView: (v: 'top' | 'front' | 'side') => void
}) {
  return (
    <Space wrap className="no-print" style={{ position: 'absolute', top: 12, right: 12, zIndex: 2 }}>
      <Button size="small" icon={<RotateCcw size={14} />} onClick={onReset}>
        复位
      </Button>
      <Button size="small" onClick={() => onView('top')}>
        顶视
      </Button>
      <Button size="small" onClick={() => onView('front')}>
        前视
      </Button>
      <Button size="small" onClick={() => onView('side')}>
        侧视
      </Button>
    </Space>
  )
}

function CameraController({
  viewRef,
}: {
  viewRef: React.MutableRefObject<'default' | 'top' | 'front' | 'side'>
}) {
  const { camera } = useThree()
  useEffect(() => {
    const v = viewRef.current
    if (v === 'top') {
      camera.position.set(0, 12, 0.01)
    } else if (v === 'front') {
      camera.position.set(0, 2, 10)
    } else if (v === 'side') {
      camera.position.set(10, 2, 0)
    } else {
      camera.position.set(5, 4, 7)
    }
    camera.lookAt(0, 0.2, 0)
    viewRef.current = 'default'
  }, [camera, viewRef])
  return null
}

export function DatasetResultViewer({ bundle, loading, onRetry }: Props) {
  const [pointSize, setPointSize] = useState(0.04)
  const [showPoints, setShowPoints] = useState(true)
  const [showCameras, setShowCameras] = useState(true)
  const viewRef = useRef<'default' | 'top' | 'front' | 'side'>('default')
  const [viewTick, setViewTick] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const resetView = () => {
    viewRef.current = 'default'
    setViewTick((n) => n + 1)
  }

  const setView = (v: 'top' | 'front' | 'side') => {
    viewRef.current = v
    setViewTick((n) => n + 1)
  }

  const toggleFullscreen = () => {
    containerRef.current?.requestFullscreen?.()
  }

  if (loading) {
    return <div style={{ padding: 48, textAlign: 'center' }}>加载稀疏重建预览…</div>
  }

  return (
    <div
      ref={containerRef}
      className="workbench-viewport workbench-grid-bg"
      style={{ position: 'relative', minHeight: 420, height: '100%' }}
    >
      <div style={{ position: 'absolute', top: 12, left: 12, zIndex: 2 }}>
        <Tag color="blue">稀疏重建预览，尚未进行模型训练</Tag>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
          预览 {bundle.displayedPoints.toLocaleString()} / 总计 {bundle.totalPoints.toLocaleString()} 个点
        </div>
      </div>
      <ViewControls onReset={resetView} onView={setView} />
      <div
        className="no-print"
        style={{
          position: 'absolute',
          bottom: 12,
          left: 12,
          right: 12,
          zIndex: 2,
          background: 'rgba(8,15,31,0.75)',
          padding: 8,
          borderRadius: 8,
        }}
      >
        <Space wrap size="middle">
          <Tooltip title="左键旋转 · 右键平移 · 滚轮缩放">
            <span style={{ fontSize: 12 }}>鼠标：旋转 / 平移 / 缩放</span>
          </Tooltip>
          <label style={{ fontSize: 12 }}>
            <input type="checkbox" checked={showPoints} onChange={(e) => setShowPoints(e.target.checked)} /> 点云
          </label>
          <label style={{ fontSize: 12 }}>
            <input type="checkbox" checked={showCameras} onChange={(e) => setShowCameras(e.target.checked)} /> 相机
          </label>
          <span style={{ fontSize: 12, width: 140 }}>点大小</span>
          <Slider min={0.02} max={0.12} step={0.01} value={pointSize} onChange={setPointSize} style={{ width: 100 }} />
          <Button size="small" icon={<Maximize2 size={14} />} onClick={toggleFullscreen}>
            全屏
          </Button>
          {onRetry ? (
            <Button size="small" onClick={onRetry}>
              重试预览
            </Button>
          ) : null}
        </Space>
      </div>
      <Canvas
        style={{ width: '100%', height: '100%', minHeight: 420, display: 'block' }}
        camera={{ position: [5, 4, 7], fov: 50 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#0a1628']} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[4, 8, 3]} intensity={1.1} />
        <OrbitControls makeDefault target={[0, 0.2, 0]} />
        <gridHelper args={[16, 16, '#3185ff', '#172740']} />
        <SparsePoints points={bundle.points} size={pointSize} visible={showPoints} />
        <CameraFrusta cameras={bundle.cameras} visible={showCameras} />
        <CameraController key={viewTick} viewRef={viewRef} />
      </Canvas>
    </div>
  )
}