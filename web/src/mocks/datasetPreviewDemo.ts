import type { DatasetCameraPose, DatasetPreviewBundle } from '@/services/types'

/** Fixed demo sparse cloud + cameras — not tied to uploaded assets until real API exists. */
export function buildDemoPreviewBundle(datasetId: string): DatasetPreviewBundle {
  const count = 2400
  const points = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const t = i / count
    points[i * 3] = (Math.sin(t * 12.5) * 3.5 + (i % 7) * 0.02) - 1
    points[i * 3 + 1] = (Math.cos(t * 8.2) * 0.4 + Math.random() * 0.02)
    points[i * 3 + 2] = (Math.cos(t * 9.1) * 2.8 + (i % 5) * 0.03) - 0.5
  }

  const cameras: DatasetCameraPose[] = []
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2
    const x = Math.cos(angle) * 4.2
    const z = Math.sin(angle) * 4.2
    cameras.push({
      id: `cam-${i}`,
      position: [x, 1.4 + (i % 3) * 0.1, z],
      target: [0, 0.2, 0],
      fovDeg: 50,
    })
  }

  return {
    datasetId,
    points,
    totalPoints: 18420,
    displayedPoints: count,
    cameras,
    isDemo: true,
  }
}

/** Deterministic pseudo-random for stable point cloud (replace Math.random in loop). */
export function buildDemoPreviewBundleStable(datasetId: string): DatasetPreviewBundle {
  const count = 2400
  const points = new Float32Array(count * 3)
  let seed = datasetId.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return (seed & 0xffff) / 0xffff
  }
  for (let i = 0; i < count; i++) {
    const t = i / count
    points[i * 3] = Math.sin(t * 12.5) * 3.5 - 1 + rnd() * 0.04
    points[i * 3 + 1] = Math.cos(t * 8.2) * 0.35 + rnd() * 0.05
    points[i * 3 + 2] = Math.cos(t * 9.1) * 2.8 - 0.5 + rnd() * 0.04
  }

  const cameras: DatasetCameraPose[] = []
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2
    cameras.push({
      id: `cam-${i}`,
      position: [Math.cos(angle) * 4.2, 1.4, Math.sin(angle) * 4.2],
      target: [0, 0.2, 0],
      fovDeg: 50,
    })
  }

  return {
    datasetId,
    points,
    totalPoints: 18420,
    displayedPoints: count,
    cameras,
    isDemo: true,
  }
}