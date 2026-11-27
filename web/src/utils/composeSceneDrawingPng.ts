import { formatSceneMeasure } from '@/domain/sceneDrawing/calibration'
import { imageEditCssFilter } from '@/domain/sceneDrawing/imageTransform'
import type { SceneDrawingDocument, SceneDrawingObject } from '@/domain/sceneDrawing/types'
import { getBlob } from '@/services/persistence/blobStore'

/** 将实景绘图文档栅格化为 PNG（不含选框/工具栏） */
export async function composeSceneDrawingToPng(doc: SceneDrawingDocument, scale = 1): Promise<Blob> {
  const width = Math.round(doc.width * scale)
  const height = Math.round(doc.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建 canvas')
  ctx.fillStyle = '#111'
  ctx.fillRect(0, 0, width, height)
  ctx.scale(scale, scale)

  const assetId = doc.workingImageAssetId || doc.originalImageAssetId
  if (!assetId) throw new Error('缺少实景底图，无法合成主图')

  const blob = await getBlob(assetId)
  if (!blob) throw new Error(`底图资源不可用：${assetId}`)
  const img = await blobToImage(blob)

  ctx.save()
  // 通过临时 canvas 应用滤镜（避免静默覆盖原图 blob）
  const filtered = await applyFiltersToImage(img, doc.imageEdit.brightness, doc.imageEdit.contrast, doc.imageEdit.saturation)
  const crop = doc.imageEdit.crop
  if (crop) {
    ctx.drawImage(filtered, crop.x, crop.y, crop.width, crop.height, 0, 0, doc.width, doc.height)
  } else if (doc.imageEdit.rotationDeg) {
    ctx.translate(doc.width / 2, doc.height / 2)
    ctx.rotate((doc.imageEdit.rotationDeg * Math.PI) / 180)
    ctx.drawImage(filtered, -doc.width / 2, -doc.height / 2, doc.width, doc.height)
  } else {
    ctx.drawImage(filtered, 0, 0, doc.width, doc.height)
  }
  ctx.restore()

  const layers = [...doc.layers].sort((a, b) => a.order - b.order)
  for (const layer of layers) {
    if (!layer.visible) continue
    for (const obj of doc.objects.filter((o) => o.layerId === layer.id)) {
      drawObject(ctx, obj, doc)
    }
  }

  // 俯瞰高度角标（有来源时）
  if (doc.sceneDiagramKind === 'overhead' && doc.heightSource !== 'unset' && doc.captureHeightMm != null) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    ctx.fillRect(8, 8, 200, 28)
    ctx.fillStyle = '#fff'
    ctx.font = '14px sans-serif'
    ctx.fillText(`拍摄高度：${doc.captureHeightMm} mm`, 14, 28)
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG 失败'))), 'image/png')
  })
}

async function applyFiltersToImage(
  img: HTMLImageElement,
  brightness: number,
  contrast: number,
  saturation: number,
): Promise<HTMLCanvasElement | HTMLImageElement> {
  if (!brightness && !contrast && !saturation) return img
  const c = document.createElement('canvas')
  c.width = img.naturalWidth || img.width
  c.height = img.naturalHeight || img.height
  const ctx = c.getContext('2d')
  if (!ctx) return img
  ctx.filter = imageEditCssFilter({
    rotationDeg: 0,
    displayScale: 1,
    brightness,
    contrast,
    saturation,
  })
  ctx.drawImage(img, 0, 0)
  return c
}

function drawEndpoint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  style: 'arrow' | 'dot' | 'slash',
  color: string,
) {
  ctx.fillStyle = color
  ctx.strokeStyle = color
  if (style === 'dot') {
    ctx.beginPath()
    ctx.arc(x, y, 3.5, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  if (style === 'slash') {
    const len = 8
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(angle + Math.PI / 2) * len, y + Math.sin(angle + Math.PI / 2) * len)
    ctx.lineTo(x - Math.cos(angle + Math.PI / 2) * len, y - Math.sin(angle + Math.PI / 2) * len)
    ctx.lineWidth = 2
    ctx.stroke()
    return
  }
  const size = 9
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x - size * Math.cos(angle - 0.4), y - size * Math.sin(angle - 0.4))
  ctx.lineTo(x - size * Math.cos(angle + 0.4), y - size * Math.sin(angle + 0.4))
  ctx.closePath()
  ctx.fill()
}

function drawObject(ctx: CanvasRenderingContext2D, obj: SceneDrawingObject, doc: SceneDrawingDocument) {
  ctx.save()
  ctx.globalAlpha = obj.style.opacity
  ctx.strokeStyle = obj.style.stroke
  ctx.fillStyle = obj.style.fill === 'none' ? 'transparent' : obj.style.fill
  ctx.lineWidth = Math.max(1, obj.style.strokeWidthMm * 3)

  switch (obj.type) {
    case 'dimension': {
      ctx.beginPath()
      ctx.moveTo(obj.a.x, obj.a.y)
      ctx.lineTo(obj.b.x, obj.b.y)
      ctx.stroke()
      const ang = Math.atan2(obj.b.y - obj.a.y, obj.b.x - obj.a.x)
      drawEndpoint(ctx, obj.a.x, obj.a.y, ang + Math.PI, obj.endpointStyle, obj.style.stroke)
      drawEndpoint(ctx, obj.b.x, obj.b.y, ang, obj.endpointStyle, obj.style.stroke)
      const label = formatSceneMeasure(obj.a, obj.b, doc.calibration, obj.labelOverride)
      ctx.fillStyle = obj.style.stroke
      ctx.font = '12px sans-serif'
      ctx.fillText(label, (obj.a.x + obj.b.x) / 2, (obj.a.y + obj.b.y) / 2 - 6)
      break
    }
    case 'continuousDimension': {
      for (let i = 0; i < obj.points.length - 1; i++) {
        const a = obj.points[i]
        const b = obj.points[i + 1]
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
        const label = formatSceneMeasure(a, b, doc.calibration)
        ctx.fillStyle = obj.style.stroke
        ctx.font = '11px sans-serif'
        ctx.fillText(label, (a.x + b.x) / 2, (a.y + b.y) / 2 - 4)
      }
      break
    }
    case 'text':
      ctx.fillStyle = obj.style.stroke
      ctx.font = `${Math.round((obj.style.fontSizeMm ?? 3.2) * 4)}px sans-serif`
      ctx.translate(obj.position.x, obj.position.y)
      ctx.rotate((obj.rotation * Math.PI) / 180)
      ctx.fillText(obj.text, 0, 0)
      break
    case 'callout':
      ctx.beginPath()
      ctx.moveTo(obj.anchor.x, obj.anchor.y)
      ctx.lineTo(obj.textPos.x, obj.textPos.y)
      ctx.stroke()
      ctx.fillStyle = obj.style.stroke
      ctx.font = '12px sans-serif'
      ctx.fillText(obj.text, obj.textPos.x + 4, obj.textPos.y)
      break
    case 'arrow': {
      ctx.beginPath()
      ctx.moveTo(obj.a.x, obj.a.y)
      ctx.lineTo(obj.b.x, obj.b.y)
      ctx.stroke()
      const ang = Math.atan2(obj.b.y - obj.a.y, obj.b.x - obj.a.x)
      drawEndpoint(ctx, obj.b.x, obj.b.y, ang, 'arrow', obj.style.stroke)
      break
    }
    case 'magnifier': {
      ctx.strokeStyle = '#ffcc00'
      ctx.strokeRect(obj.source.x, obj.source.y, obj.source.width, obj.source.height)
      ctx.strokeRect(obj.view.x, obj.view.y, obj.view.width, obj.view.height)
      ctx.fillStyle = '#ffcc00'
      ctx.font = '11px sans-serif'
      ctx.fillText(`×${obj.magnification}`, obj.view.x + 4, obj.view.y + 14)
      // 源→视口连线
      ctx.beginPath()
      ctx.moveTo(obj.source.x + obj.source.width, obj.source.y)
      ctx.lineTo(obj.view.x, obj.view.y)
      ctx.stroke()
      break
    }
    case 'overviewBox':
      ctx.strokeStyle = obj.style.stroke
      ctx.setLineDash([6, 4])
      ctx.strokeRect(obj.rect.x, obj.rect.y, obj.rect.width, obj.rect.height)
      ctx.setLineDash([])
      ctx.fillStyle = obj.style.stroke
      ctx.font = '12px sans-serif'
      ctx.fillText(obj.title || '尺寸总览', obj.rect.x + 4, obj.rect.y + 14)
      break
    default:
      break
  }
  ctx.restore()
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
