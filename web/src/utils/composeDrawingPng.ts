import { dimensionLabel } from '@/domain/drawing/calibration'
import {
  GBT_SYMBOLS,
  resolveGbtSymbolHref,
} from '@/domain/drawing/gbtSymbolCatalog'
import { DEFAULT_PAPER_LINE_WIDTH_B_MM } from '@/domain/drawing/lineStyles'
import { pointsToSvgPath, resolveStrokeGeometry } from '@/domain/drawing/lineStyleGeometry'
import type { DrawingDocument, DrawingObject } from '@/domain/drawing/types'
import { getBlob } from '@/services/persistence/blobStore'

function assetBase() {
  return (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'
}

export class DrawingExportError extends Error {
  constructor(
    message: string,
    public readonly failedSymbolIds: string[] = [],
  ) {
    super(message)
    this.name = 'DrawingExportError'
  }
}

/** 将绘图文档栅格化为 PNG（不含选框/控制点/工具栏） */
export async function composeDrawingToPng(doc: DrawingDocument, dpiScale = 1): Promise<Blob> {
  const width = Math.round(doc.width * dpiScale)
  const height = Math.round(doc.height * dpiScale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建 canvas')
  ctx.scale(dpiScale, dpiScale)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, doc.width, doc.height)

  if (doc.background.kind === 'grid') {
    drawGrid(ctx, doc.width, doc.height, 20)
  }

  if (doc.background.kind === 'image' && doc.background.imageAssetId) {
    const blob = await getBlob(doc.background.imageAssetId)
    if (blob) {
      const img = await blobToImage(blob)
      ctx.globalAlpha = doc.background.opacity
      const s = doc.background.scale || 1
      ctx.drawImage(img, doc.background.offsetX, doc.background.offsetY, img.width * s, img.height * s)
      ctx.globalAlpha = 1
    }
  }

  const symbolIds = [
    ...new Set(doc.objects.filter((o): o is Extract<DrawingObject, { type: 'symbol' }> => o.type === 'symbol').map((o) => o.symbolId)),
  ]
  const symbolImages = await preloadSymbols(symbolIds)

  const paperB = doc.paperLineWidthBMm ?? DEFAULT_PAPER_LINE_WIDTH_B_MM
  const layers = [...doc.layers].sort((a, b) => a.order - b.order)
  for (const layer of layers) {
    if (!layer.visible) continue
    for (const obj of doc.objects.filter((o) => o.layerId === layer.id)) {
      drawObject(ctx, obj, doc, paperB, symbolImages)
    }
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG 失败'))), 'image/png')
  })
}

async function preloadSymbols(ids: string[]): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>()
  const failed: string[] = []
  const base = assetBase()

  await Promise.all(
    ids.map(async (id) => {
      const href = resolveGbtSymbolHref(id, base)
      if (!href) {
        failed.push(id)
        return
      }
      try {
        const img = await loadImage(href)
        map.set(id, img)
      } catch {
        failed.push(id)
      }
    }),
  )

  if (failed.length) {
    throw new DrawingExportError(
      `符号资源加载失败，无法导出：${failed.join(', ')}。请检查 public/gbt11797 是否完整（共 ${GBT_SYMBOLS.length} 项）。`,
      failed,
    )
  }
  return map
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`load failed: ${src}`))
    img.src = src
  })
}

function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, step: number) {
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  ctx.lineWidth = 1
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }
}

function applyStroke(
  ctx: CanvasRenderingContext2D,
  obj: DrawingObject,
  paperB: number,
  points: { x: number; y: number }[],
) {
  const geom = resolveStrokeGeometry({
    code: obj.style.lineStyleCode,
    points,
    paperLineWidthBMm: paperB,
    customStrokeWidth: obj.style.strokeWidth,
  })
  ctx.lineWidth = geom.lineWidth
  if (geom.dashArray.length) ctx.setLineDash(geom.dashArray)
  else if (!obj.style.lineStyleCode && obj.style.strokeDasharray) {
    ctx.setLineDash(obj.style.strokeDasharray.split(/[,\s]+/).map(Number).filter(Boolean))
  } else {
    ctx.setLineDash([])
  }
  ctx.beginPath()
  const pts = geom.points
  if (!pts.length) return
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.stroke()
  // silence unused helper in tree-shaken builds
  void pointsToSvgPath
}

function drawObject(
  ctx: CanvasRenderingContext2D,
  obj: DrawingObject,
  doc: DrawingDocument,
  paperB: number,
  symbolImages: Map<string, HTMLImageElement>,
) {
  const { stroke, fill, opacity, fontSize } = obj.style
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.strokeStyle = stroke
  ctx.fillStyle = fill === 'none' ? 'transparent' : fill
  const t = obj.transform
  ctx.translate(t.x, t.y)
  ctx.rotate((t.rotation * Math.PI) / 180)
  ctx.scale(t.scaleX, t.scaleY)

  switch (obj.type) {
    case 'line':
      applyStroke(ctx, obj, paperB, [
        { x: 0, y: 0 },
        { x: obj.x2, y: obj.y2 },
      ])
      break
    case 'arrow':
      applyStroke(ctx, obj, paperB, [
        { x: 0, y: 0 },
        { x: obj.x2, y: obj.y2 },
      ])
      drawArrowHead(ctx, 0, 0, obj.x2, obj.y2, stroke)
      break
    case 'polyline':
      if (obj.points.length) {
        const geom = resolveStrokeGeometry({
          code: obj.style.lineStyleCode,
          points: obj.points,
          paperLineWidthBMm: paperB,
          customStrokeWidth: obj.style.strokeWidth,
        })
        ctx.lineWidth = geom.lineWidth
        ctx.setLineDash(geom.dashArray)
        ctx.beginPath()
        ctx.moveTo(geom.points[0].x, geom.points[0].y)
        for (let i = 1; i < geom.points.length; i++) ctx.lineTo(geom.points[i].x, geom.points[i].y)
        if (obj.closed) ctx.closePath()
        if (fill !== 'none') ctx.fill()
        ctx.stroke()
      }
      break
    case 'rect':
      ctx.lineWidth = obj.style.strokeWidth
      if (obj.style.strokeDasharray) {
        ctx.setLineDash(obj.style.strokeDasharray.split(/[,\s]+/).map(Number).filter(Boolean))
      }
      if (fill !== 'none') ctx.fillRect(0, 0, obj.width, obj.height)
      ctx.strokeRect(0, 0, obj.width, obj.height)
      break
    case 'ellipse':
      ctx.lineWidth = obj.style.strokeWidth
      ctx.beginPath()
      ctx.ellipse(0, 0, Math.abs(obj.rx), Math.abs(obj.ry), 0, 0, Math.PI * 2)
      if (fill !== 'none') ctx.fill()
      ctx.stroke()
      break
    case 'text':
      ctx.fillStyle = stroke
      ctx.font = `${fontSize ?? 14}px sans-serif`
      ctx.fillText(obj.text || '', 0, 0)
      break
    case 'dimension': {
      applyStroke(
        ctx,
        { ...obj, style: { ...obj.style, lineStyleCode: obj.style.lineStyleCode ?? 'B' } },
        paperB,
        [
          { x: 0, y: 0 },
          { x: obj.x2, y: obj.y2 },
        ],
      )
      const label = dimensionLabel(
        { x: t.x, y: t.y },
        { x: t.x + obj.x2, y: t.y + obj.y2 },
        doc.calibration,
        obj.labelOverride,
      )
      ctx.fillStyle = stroke
      ctx.font = '12px sans-serif'
      ctx.fillText(label, obj.x2 / 2, obj.y2 / 2 - 6)
      break
    }
    case 'symbol': {
      const img = symbolImages.get(obj.symbolId)
      if (!img) {
        // preloadSymbols 已保证失败时抛错；此处为类型守卫
        throw new DrawingExportError(`符号未预加载：${obj.symbolId}`, [obj.symbolId])
      }
      ctx.drawImage(img, 0, 0, obj.width, obj.height)
      break
    }
    default:
      break
  }
  ctx.restore()
}

function drawArrowHead(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string) {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const size = 10
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - size * Math.cos(angle - 0.4), y2 - size * Math.sin(angle - 0.4))
  ctx.lineTo(x2 - size * Math.cos(angle + 0.4), y2 - size * Math.sin(angle + 0.4))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function blobToImage(blob: Blob) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('底图加载失败'))
    }
    img.src = url
  })
}
