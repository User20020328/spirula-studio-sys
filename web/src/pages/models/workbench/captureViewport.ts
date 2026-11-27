export async function captureWebGlCanvas(glCanvas: HTMLCanvasElement | null, includeOverlay?: HTMLCanvasElement) {
  if (!glCanvas) throw new Error('视口未就绪')
  const w = glCanvas.width
  const h = glCanvas.height
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const ctx = out.getContext('2d')!
  ctx.drawImage(glCanvas, 0, 0)
  if (includeOverlay) ctx.drawImage(includeOverlay, 0, 0, w, h)
  return out
}