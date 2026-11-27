import type { DemoPoint } from '@/domain/workbench/demoSplatDocument'

export interface FloaterAnalysisParams {
  cellSize: number
  keepLargestN: number
}

export interface FloaterAnalysisResult {
  candidate: Uint8Array
  componentCount: number
  largestSizes: number[]
}

class UnionFind {
  parent: number[]
  size: number[]
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i)
    this.size = Array(n).fill(1)
  }
  find(a: number): number {
    let x = a
    while (this.parent[x] !== x) x = this.parent[x]
    let y = a
    while (this.parent[y] !== y) {
      const next = this.parent[y]
      this.parent[y] = x
      y = next
    }
    return x
  }
  union(a: number, b: number) {
    const ra = this.find(a)
    const rb = this.find(b)
    if (ra === rb) return
    if (this.size[ra] < this.size[rb]) {
      this.parent[ra] = rb
      this.size[rb] += this.size[ra]
    } else {
      this.parent[rb] = ra
      this.size[ra] += this.size[rb]
    }
  }
}

export function analyzeFloaters(
  points: DemoPoint[],
  deleted: Uint8Array | undefined,
  params: FloaterAnalysisParams,
): FloaterAnalysisResult {
  const n = points.length
  const uf = new UnionFind(n)
  const cell = params.cellSize
  const grid = new Map<string, number[]>()
  const active: number[] = []
  for (let i = 0; i < n; i++) {
    if (deleted?.[i]) continue
    active.push(i)
    const key = `${Math.floor(points[i].x / cell)},${Math.floor(points[i].y / cell)},${Math.floor(points[i].z / cell)}`
    const bucket = grid.get(key) ?? []
    bucket.push(i)
    grid.set(key, bucket)
  }
  for (const i of active) {
    const px = Math.floor(points[i].x / cell)
    const py = Math.floor(points[i].y / cell)
    const pz = Math.floor(points[i].z / cell)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const key = `${px + dx},${py + dy},${pz + dz}`
          const bucket = grid.get(key)
          if (!bucket) continue
          for (const j of bucket) if (j !== i) uf.union(i, j)
        }
      }
    }
  }
  const compSize = new Map<number, number>()
  for (const i of active) {
    const r = uf.find(i)
    compSize.set(r, (compSize.get(r) ?? 0) + 1)
  }
  const sizes = [...compSize.entries()].sort((a, b) => b[1] - a[1])
  const keepRoots = new Set(sizes.slice(0, Math.max(1, params.keepLargestN)).map(([r]) => r))
  const candidate = new Uint8Array(n)
  for (const i of active) {
    const r = uf.find(i)
    if (!keepRoots.has(r)) candidate[i] = 1
  }
  return {
    candidate,
    componentCount: compSize.size,
    largestSizes: sizes.slice(0, 5).map(([, s]) => s),
  }
}