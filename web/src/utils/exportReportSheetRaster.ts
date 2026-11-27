import { TYPE_C_EXPORT_DPI, TYPE_C_JPEG_QUALITY, TYPE_C_PAGE, typeCMmToPx } from '@/domain/sceneTypeCLayout'
import { EXPORT_DPI, mmToPx, PAGE } from '@/domain/recordTypeBLayout'

export type SheetRasterFormat = 'png' | 'jpeg'

/**
 * 将已挂载的报告纸面节点栅格化为 PNG/JPEG。
 * 编辑叠加层应带 .report-type-b-edit-only / .report-type-c-edit-only / .no-print。
 */
export async function exportReportSheetRaster(
  node: HTMLElement,
  opts: {
    format?: SheetRasterFormat
    dpi?: number
    quality?: number
    page?: { widthMm: number; heightMm: number }
    editOnlySelectors?: string[]
  } = {},
): Promise<Blob> {
  const format = opts.format ?? 'png'
  const page = opts.page ?? { widthMm: PAGE.widthMm, heightMm: PAGE.heightMm }
  const dpi = opts.dpi ?? (page.widthMm === TYPE_C_PAGE.widthMm ? TYPE_C_EXPORT_DPI : EXPORT_DPI)
  const quality = opts.quality ?? TYPE_C_JPEG_QUALITY
  const width = Math.round(typeCMmToPx(page.widthMm, dpi))
  const height = Math.round(typeCMmToPx(page.heightMm, dpi))
  // typeCMmToPx === mmToPx formula; keep B path compatible
  void mmToPx

  const clone = node.cloneNode(true) as HTMLElement
  const selectors = opts.editOnlySelectors ?? [
    '.report-type-b-edit-only',
    '.report-type-c-edit-only',
    '.no-print',
  ]
  clone.querySelectorAll(selectors.join(', ')).forEach((el) => el.remove())
  clone.style.transform = 'none'
  clone.style.boxShadow = 'none'
  clone.style.width = `${page.widthMm}mm`
  clone.style.height = `${page.heightMm}mm`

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
    <div xmlns="http://www.w3.org/1999/xhtml" style="width:${page.widthMm}mm;height:${page.heightMm}mm;">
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
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png'
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(`${format} 编码失败`))), mime, quality)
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

export function buildExportFileName(opts: {
  projectCode?: string
  reportKind: string
  sceneDiagramKind?: string
  format: SheetRasterFormat
  draft?: boolean
}): string {
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const parts = [
    opts.projectCode || 'case',
    opts.reportKind,
    opts.sceneDiagramKind,
    opts.draft ? 'draft' : 'export',
    ts,
  ].filter(Boolean)
  return `${parts.join('_')}.${opts.format === 'jpeg' ? 'jpg' : 'png'}`
}
