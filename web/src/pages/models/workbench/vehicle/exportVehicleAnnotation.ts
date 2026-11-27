import type { VehicleRecord } from '@/services/types'

export async function exportVehicleAnnotationImage(
  baseImage: HTMLCanvasElement | HTMLImageElement,
  records: VehicleRecord[],
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const ctx = out.getContext('2d')!
  ctx.drawImage(baseImage, 0, 0, width, height)
  for (const r of records) {
    if (!r.bbox2d) continue
    const { x, y, w, h } = r.bbox2d
    const px = x * width
    const py = y * height
    const pw = w * width
    const ph = h * height
    ctx.strokeStyle = '#f2706d'
    ctx.lineWidth = 2
    ctx.strokeRect(px, py, pw, ph)
    ctx.fillStyle = 'rgba(8,15,31,0.85)'
    ctx.fillRect(px, py - 18, Math.max(120, pw), 18)
    ctx.fillStyle = '#edf3ff'
    ctx.font = '12px sans-serif'
    const label = `${r.color} | ${r.vehicleType} | ${r.plateText || '—'}`
    ctx.fillText(label, px + 4, py - 5)
  }
  return out
}