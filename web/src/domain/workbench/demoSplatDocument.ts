export interface DemoPoint {
  x: number
  y: number
  z: number
}

export interface DemoSplatDocument {
  modelId: string
  declaredCount: number
  previewCount: number
  points: DemoPoint[]
}

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashSeed(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export function createDemoSplatDocument(modelId: string, declaredCount = 6_000_000): DemoSplatDocument {
  const previewCount = Math.min(8000, Math.max(2000, Math.floor(declaredCount / 750)))
  const rnd = mulberry32(hashSeed(modelId))
  const points: DemoPoint[] = []
  for (let i = 0; i < previewCount; i++) {
    points.push({
      x: (rnd() - 0.5) * 8,
      y: rnd() * 0.8 + 0.05,
      z: (rnd() - 0.5) * 8,
    })
  }
  return { modelId, declaredCount, previewCount, points }
}

export function positionsArray(doc: DemoSplatDocument): Float32Array {
  const arr = new Float32Array(doc.points.length * 3)
  doc.points.forEach((p, i) => {
    arr[i * 3] = p.x
    arr[i * 3 + 1] = p.y
    arr[i * 3 + 2] = p.z
  })
  return arr
}