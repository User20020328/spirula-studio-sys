/**
 * 生成含代表性符号 + 六种图线的检查样张（SVG），并校验 98 个资源文件存在。
 * 画布截图 vs 导出 PNG 需在浏览器中打开该 SVG / 走 composeDrawingToPng 人工对比。
 */
import fs from 'fs'
import path from 'path'

const root = path.resolve('public/gbt11797')
const json = JSON.parse(fs.readFileSync(path.join(root, 'symbols.json'), 'utf8'))
const svgDir = path.join(root, 'svg')
const files = fs.readdirSync(svgDir).filter((f) => f.endsWith('.svg'))
if (files.length !== 98) {
  console.error('expected 98 svgs, got', files.length)
  process.exit(1)
}
for (const s of json.symbols) {
  const p = path.join(root, s.svg)
  if (!fs.existsSync(p)) {
    console.error('missing', s.svg)
    process.exit(1)
  }
}

const sampleSymbols = ['t01_03', 't02_01', 't03_01', 't06_01', 't08_02', 't10_01']
const lines = [
  { code: 'A', y: 80, label: 'A 粗实线' },
  { code: 'B', y: 120, label: 'B 细实线' },
  { code: 'C', y: 160, label: 'C 波浪线' },
  { code: 'D', y: 200, label: 'D 双折线' },
  { code: 'F', y: 240, label: 'F 虚线' },
  { code: 'G', y: 280, label: 'G 点画线' },
]

function wavePath(x1, y1, x2, y2) {
  const L = x2 - x1
  const amp = 4
  const samples = 32
  let d = `M${x1} ${y1}`
  for (let i = 1; i <= samples; i++) {
    const t = i / samples
    const x = x1 + L * t
    const y = y1 + Math.sin(t * Math.PI * 4) * amp
    d += ` L${x} ${y}`
  }
  return d
}

function zigPath(x1, y1, x2, y2) {
  const amp = 5
  return `M${x1} ${y1} L${x1 + 30} ${y1 - amp} L${x1 + 60} ${y1} L${x1 + 90} ${y1 + amp} L${x1 + 120} ${y1} L${x1 + 150} ${y1 - amp} L${x2} ${y2}`
}

let body = ''
sampleSymbols.forEach((id, i) => {
  const x = 40 + (i % 3) * 140
  const y = 320 + Math.floor(i / 3) * 120
  body += `<image href="/gbt11797/svg/${id}.svg" x="${x}" y="${y}" width="100" height="80" preserveAspectRatio="xMidYMid meet"/>`
  body += `<text x="${x}" y="${y + 95}" font-size="11" fill="#333">${id}</text>`
})

for (const line of lines) {
  let d
  let dash = ''
  let sw = line.code === 'A' ? 2.5 : 0.8
  if (line.code === 'C') d = wavePath(180, line.y, 520, line.y)
  else if (line.code === 'D') d = zigPath(180, line.y, 520, line.y)
  else {
    d = `M180 ${line.y} H520`
    if (line.code === 'F') dash = 'stroke-dasharray="8 4"'
    if (line.code === 'G') dash = 'stroke-dasharray="12 3 1.5 3"'
  }
  body += `<text x="40" y="${line.y + 4}" font-size="12" fill="#111">${line.label}</text>`
  body += `<path d="${d}" fill="none" stroke="#111" stroke-width="${sw}" ${dash}/>`
}

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="560" viewBox="0 0 640 560">
  <rect width="640" height="560" fill="#fff"/>
  <text x="24" y="36" font-size="16" font-family="serif" fill="#111">GB/T 11797 符号 + 表 D.1 图线检查样张</text>
  <text x="24" y="56" font-size="11" fill="#666">资源：描摹矢量 vectorized_pending_review · 共 ${files.length} 符号</text>
  ${body}
</svg>
`

const outDir = path.resolve('tmp')
fs.mkdirSync(outDir, { recursive: true })
const outSvg = path.join(outDir, 'gbt11797-sample-sheet.svg')
fs.writeFileSync(outSvg, svg)

const sampleDoc = {
  id: 'sample-gbt',
  reportId: 'sample',
  version: 2,
  name: 'GBT11797 检查样张',
  width: 640,
  height: 560,
  paperLineWidthBMm: 0.5,
  symbolLibraryId: 'gbt11797-2005',
  background: { kind: 'blank', opacity: 1, locked: true, offsetX: 0, offsetY: 0, scale: 1 },
  calibration: { status: 'uncalibrated', unit: 'm' },
  layers: [{ id: 'layer-road', name: '道路', visible: true, locked: false, order: 0 }],
  objects: [
    ...lines.map((line, i) => ({
      id: `line-${line.code}`,
      type: 'line',
      layerId: 'layer-road',
      x2: 340,
      y2: 0,
      transform: { x: 180, y: line.y, rotation: 0, scaleX: 1, scaleY: 1 },
      style: {
        stroke: '#111111',
        strokeWidth: 2,
        fill: 'none',
        opacity: 1,
        lineStyleCode: line.code,
      },
    })),
    ...sampleSymbols.map((id, i) => ({
      id: `sym-${id}`,
      type: 'symbol',
      layerId: 'layer-road',
      symbolId: id,
      width: 100,
      height: 80,
      transform: {
        x: 40 + (i % 3) * 140,
        y: 320 + Math.floor(i / 3) * 120,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
      },
      style: { stroke: 'none', strokeWidth: 0, fill: 'none', opacity: 1 },
    })),
  ],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}
fs.writeFileSync(path.join(outDir, 'gbt11797-sample-doc.json'), JSON.stringify(sampleDoc, null, 2))
console.log('wrote', outSvg)
console.log('wrote', path.join(outDir, 'gbt11797-sample-doc.json'))
console.log('assets ok:', files.length)
