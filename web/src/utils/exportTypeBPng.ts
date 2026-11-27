import { EXPORT_DPI, mmToPx, PAGE } from '@/domain/recordTypeBLayout'

/**
 * 将已挂载的 B 型纸面节点栅格化为 PNG（明确 DPI）。
 * 依赖浏览器 SVG foreignObject；编辑叠加层应带 .report-type-b-edit-only 以便排除。
 */
export async function exportTypeBNodeToPng(
  node: HTMLElement,
  opts?: { dpi?: number; fileName?: string },
): Promise<Blob> {
  const dpi = opts?.dpi ?? EXPORT_DPI
  const width = Math.round(mmToPx(PAGE.widthMm, dpi))
  const height = Math.round(mmToPx(PAGE.heightMm, dpi))

  const clone = node.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.report-type-b-edit-only, .no-print').forEach((el) => el.remove())
  clone.style.transform = 'none'
  clone.style.boxShadow = 'none'
  clone.style.width = `${PAGE.widthMm}mm`
  clone.style.height = `${PAGE.heightMm}mm`

  const styleText = Array.from(document.styleSheets)
    .map((sheet) => {
      try {
        return Array.from(sheet.cssRules)
          .map((r) => r.cssText)
          .join('\n')
      } catch {
        return ''
      }
    })
    .join('\n')

  const serializer = new XMLSerializer()
  const xhtml = serializer.serializeToString(clone)
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <foreignObject width="100%" height="100%">
    <div xmlns="http://www.w3.org/1999/xhtml" style="width:${PAGE.widthMm}mm;height:${PAGE.heightMm}mm;">
      <style>${styleText}</style>
      ${xhtml}
    </div>
  </foreignObject>
</svg>`

  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)
  try {
    const img = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('无法创建 canvas')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG 编码失败'))), 'image/png')
    })
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('SVG 栅格化失败'))
    img.src = url
  })
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}
