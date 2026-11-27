/**
 * 导出 B 型空白模板与填充示例（HTML + 尝试 PNG/PDF）。
 * 本仓库为 Vite 前端，无 Gradle；以 npm build + 本脚本作为交付验证。
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const outDir = join(root, 'artifacts', 'type-b-record')
const css = readFileSync(join(root, 'src', 'styles', 'report-type-b.css'), 'utf8')

mkdirSync(outDir, { recursive: true })

function sheetHtml(fields) {
  const f = fields
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>Type B Record Sample</title>
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap" rel="stylesheet" />
<style>
html,body{margin:0;background:#ddd}
${css}
.report-type-b-page{box-shadow:none;margin:0}
</style>
</head>
<body>
<div class="report-type-b-page" data-report-template="type-b-record">
  <div class="report-type-b-graphic">
    <h1 class="report-type-b-title">道路交通事故现场图</h1>
    <div class="report-type-b-frame">
      <table class="report-type-b-table">
        <colgroup>
          <col style="width:39.8mm" /><col style="width:102.1mm" />
          <col style="width:23.7mm" /><col style="width:26.0mm" />
          <col style="width:21.5mm" /><col style="width:44.0mm" />
        </colgroup>
        <tbody>
          <tr class="row-arrive">
            <th class="label">到达事故现场时间</th>
            <td class="value">${f.arrive}</td>
            <th class="label">天　气</th>
            <td class="value">${f.weather}</td>
            <th class="label">路面性质</th>
            <td class="value">${f.road}</td>
          </tr>
          <tr class="row-place">
            <th class="label">事故发生地点</th>
            <td class="value" colspan="5">${f.place}</td>
          </tr>
        </tbody>
      </table>
      <div class="report-type-b-grid">
        <div class="report-type-b-direction" aria-hidden>
          <span>方向：</span>
          <svg class="report-type-b-direction-arrow" viewBox="0 0 40 70" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 2 L28 22 L22 22 L22 68 L18 68 L18 22 L12 22 Z" fill="#000" />
          </svg>
        </div>
        ${f.meta ? `<div class="report-type-b-meta-corner">${f.meta}</div>` : ''}
      </div>
      <div class="report-type-b-notes">
        <div class="report-type-b-note-line"><span class="note-label">说明：</span><span class="note-body">${f.note0}</span></div>
        <div class="report-type-b-note-line"><span class="note-body">${f.note1}</span></div>
        <div class="report-type-b-note-line report-type-b-draw-time">
          <span class="note-label">绘图时间：</span>
          <span class="note-body" style="flex:0 1 auto">${f.drawTime}</span>
        </div>
      </div>
    </div>
    <div class="report-type-b-signatures">
      <span>勘查员：${f.surveyor}</span>
      <span>绘图员：${f.draftsperson}</span>
      <span>当事人签字：${f.party}</span>
      <span>见证人签字：${f.witness}</span>
    </div>
  </div>
</div>
</body>
</html>`
}

const blank = {
  arrive: '年　　月　　日　　时　　分',
  weather: '',
  road: '',
  place: '',
  note0: '',
  note1: '',
  drawTime: '',
  surveyor: '',
  draftsperson: '',
  party: '',
  witness: '',
  meta: '',
}

const filled = {
  arrive: '2026 年 3 月 20 日 08 时 40 分',
  weather: '晴',
  road: '沥青',
  place:
    '苏州市工业园区星湖街 328 号园区东入口与支路交叉口（长地址换行验证：南侧辅道拓宽段）',
  note0: '现场车道标线清晰；北侧人行道存在施工围挡，已单独标注。',
  note1: '雨天留痕明显区域已在图中以虚线示意；手写签名栏保留。',
  drawTime: '2026 年 3 月 22 日',
  surveyor: '赵工',
  draftsperson: '赵工',
  party: '张某',
  witness: '李某',
  meta: '单位：米　比例：未按比例绘制',
}

const blankPath = join(outDir, 'type-b-blank.html')
const filledPath = join(outDir, 'type-b-filled.html')
writeFileSync(blankPath, sheetHtml(blank), 'utf8')
writeFileSync(filledPath, sheetHtml(filled), 'utf8')

const checklist = {
  paper: {
    size: 'A4 297×210mm landscape',
    marginTopMm: 25,
    marginLeftMm: 20,
    graphicAreaMm: '257×170 (title+frame+signatures; NOT grid-only)',
    status: 'VERIFIED_FROM_SPEC',
  },
  estimatedFromScreenshot: [
    'titleHeightMm=13.0',
    'frameHeightMm=148.9',
    'signatureHeightMm=8.1',
    'tableRow1Mm=6.7',
    'tableRow2Mm=5.8',
    'notesBlockMm=18.4',
    'titlePt=16 (ESTIMATED)',
    'bodyPt=10.5 (ESTIMATED)',
    'titleLetterSpacingMm=4.2 (ESTIMATED)',
    'gridScreenshot≈4.0mm → CHOSEN 5mm per spec options',
  ],
  unverified: [
    'Original B-type blank PDF/HD vector not found in repo',
    'Exact typeface name of paper form not verified',
    'Exact title point size / baseline not verified from vector source',
  ],
  compareItems: [
    { item: '标题「道路交通事故现场图」居中宋体字距', result: 'implemented; size ESTIMATED 16pt' },
    { item: '顶栏两行表（到达时间/天气/路面性质/地点）', result: 'implemented' },
    { item: '网格绘图区+右上方向标', result: 'implemented; grid 5mm CHOSEN' },
    { item: '说明行+绘图时间右置', result: 'implemented' },
    { item: '签名在图框外四栏', result: 'implemented' },
    { item: '长地址/中文/日期/签名填写', result: 'filled sample includes' },
  ],
  outputs: {
    blankHtml: blankPath,
    filledHtml: filledPath,
  },
  note: 'No Gradle in sys/web; validation via npm run build + this script.',
}

function findBrowser() {
  const candidates = [
    process.env.EDGE_PATH,
    'C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe',
    'C:\\\\Program Files\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe',
    'C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe',
  ].filter(Boolean)
  return candidates.find((p) => existsSync(p))
}

const browser = findBrowser()
const pngs = {}
if (browser) {
  for (const [name, html] of [
    ['type-b-blank', blankPath],
    ['type-b-filled', filledPath],
  ]) {
    const png = join(outDir, `${name}-150dpi.png`)
    // 150 DPI: 297mm=11.6929in → 1754px; 210mm=8.2677in → 1240px
    const r = spawnSync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        `--screenshot=${png}`,
        '--window-size=1754,1240',
        '--hide-scrollbars',
        `file:///${html.replace(/\\/g, '/')}`,
      ],
      { encoding: 'utf8' },
    )
    pngs[name] = { png, status: r.status, stderr: (r.stderr || '').slice(0, 400) }

    const pdf = join(outDir, `${name}.pdf`)
    const r2 = spawnSync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        `--print-to-pdf=${pdf}`,
        '--no-pdf-header-footer',
        `file:///${html.replace(/\\/g, '/')}`,
      ],
      { encoding: 'utf8' },
    )
    pngs[`${name}-pdf`] = { pdf, status: r2.status, stderr: (r2.stderr || '').slice(0, 400) }
  }
} else {
  checklist.browserExport = 'SKIPPED: Edge/Chrome not found'
}

checklist.browserExports = pngs
writeFileSync(join(outDir, 'verification.json'), JSON.stringify(checklist, null, 2), 'utf8')
console.log('Wrote samples to', outDir)
console.log(JSON.stringify({ blankPath, filledPath, browser: browser || null, pngs }, null, 2))
