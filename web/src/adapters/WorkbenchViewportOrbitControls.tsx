import { OrbitControls } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'

/** 区域框选时关闭左键旋转，保留滚轮缩放与中键平移；Alt 时由遮罩穿透以旋转相机 */
export function WorkbenchViewportOrbitControls({ regionSelectLock }: { regionSelectLock: boolean }) {
  const mouseButtons = useMemo(
    () =>
      regionSelectLock
        ? {
            LEFT: -1 as THREE.MOUSE,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.PAN,
          }
        : undefined,
    [regionSelectLock],
  )

  return (
    <OrbitControls
      makeDefault
      target={[0, 0.25, 0]}
      enableRotate={!regionSelectLock}
      enablePan
      enableZoom
      mouseButtons={mouseButtons}
    />
  )
}