import fs from 'fs'

const j = JSON.parse(fs.readFileSync('public/gbt11797/symbols.json', 'utf8'))

function toUiCategory(raw) {
  if (raw === '人体' || raw === '牲畜') return '人体与牧畜'
  if (raw === '土地利用、植被和地物') return '土地利用植被及地形'
  if (raw === '交通现象' || raw === '其他') return '交通现象与其他'
  return raw
}

const UI_ORDER = [
  '机动车',
  '非机动车',
  '人体与牧畜',
  '道路结构与功能',
  '安全设施',
  '土地利用植被及地形',
  '动态痕迹',
  '交通现象与其他',
]

const symbols = j.symbols.map((s) => {
  const ui = toUiCategory(s.category)
  return {
    id: s.id,
    nameZh: s.name,
    category: s.category,
    uiCategory: ui,
    table: s.table ?? null,
    row: s.row ?? null,
    variant: s.variant ?? 'main',
    pdfPage: s.pdfPage ?? null,
    svgHref: `/gbt11797/${s.svg}`,
    sourceWidth: s.sourceWidth,
    sourceHeight: s.sourceHeight,
    status: s.status,
    isExtraExample: s.id === 't08_02_dual_tire',
  }
})

const out = `/** Auto-generated from public/gbt11797/symbols.json — GB/T 11797-2005 traced SVG pack.
 *  Resources are vectorized_pending_review (traced), not an officially certified symbol library.
 *  Re-run: node scripts/gen-gbt-catalog.mjs
 */
export const GBT_SYMBOL_LIBRARY_ID = 'gbt11797-2005' as const
export const GBT_SYMBOL_LIBRARY_VERSION = '${j.packVersion || j.version || '2005-svg-1'}' as const
export const GBT_SYMBOL_DISCLAIMER =
  '符号资源为描摹矢量（vectorized_pending_review），非官方认证符号库，仅供现场绘图参考。'

export type GbtSymbolStatus = 'vectorized_pending_review' | string

export interface GbtSymbolMeta {
  id: string
  nameZh: string
  category: string
  uiCategory: string
  table: number | null
  row: number | null
  variant: string
  pdfPage: number | null
  svgHref: string
  sourceWidth: number
  sourceHeight: number
  status: GbtSymbolStatus
  isExtraExample: boolean
}

export const GBT_UI_CATEGORIES: { key: string; label: string }[] = ${JSON.stringify(
  UI_ORDER.map((k) => ({ key: k, label: k })),
  null,
  2,
)}

export const GBT_SYMBOLS: GbtSymbolMeta[] = ${JSON.stringify(symbols, null, 2)}

export function resolveGbtSymbolHref(id: string, baseUrl = ''): string | undefined {
  const meta = GBT_SYMBOLS.find((s) => s.id === id)
  if (!meta) return undefined
  const base = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
  return \`\${base}\${meta.svgHref}\`
}

export function getGbtSymbol(id: string): GbtSymbolMeta | undefined {
  return GBT_SYMBOLS.find((s) => s.id === id)
}

export function symbolsForUiCategory(uiCategory: string): GbtSymbolMeta[] {
  if (!uiCategory || uiCategory === 'all') return GBT_SYMBOLS
  return GBT_SYMBOLS.filter((s) => s.uiCategory === uiCategory)
}

export function searchGbtSymbols(query: string, uiCategory = 'all'): GbtSymbolMeta[] {
  const q = query.trim().toLowerCase()
  const pool = symbolsForUiCategory(uiCategory)
  if (!q) return pool
  return pool.filter((s) => {
    const table = s.table != null ? \`表\${s.table}\` : ''
    const row = s.row != null ? String(s.row) : ''
    const code =
      s.table != null && s.row != null
        ? \`t\${String(s.table).padStart(2, '0')}_\${String(s.row).padStart(2, '0')}\`
        : ''
    return (
      s.id.toLowerCase().includes(q) ||
      s.nameZh.toLowerCase().includes(q) ||
      s.category.includes(query.trim()) ||
      table.includes(query.trim()) ||
      row.includes(q) ||
      code.includes(q)
    )
  })
}

export function defaultSymbolDisplaySize(
  meta: GbtSymbolMeta,
  maxEdge = 96,
): { width: number; height: number } {
  const w = Math.max(1, meta.sourceWidth)
  const h = Math.max(1, meta.sourceHeight)
  const scale = maxEdge / Math.max(w, h)
  return { width: Math.round(w * scale), height: Math.round(h * scale) }
}

/** APP SymbolLibrary legacy aliases + web scene-symbols ids */
export const LEGACY_SYMBOL_ALIASES: Record<string, string> = {
  bus_top: 't01_01',
  bus_side: 't01_02',
  car_top: 't01_03',
  veh_car_top: 't01_03',
  car_side: 't01_04',
  veh_car_side: 't01_04',
  truck_top: 't01_05',
  veh_truck_top: 't01_05',
  truck_side_flat: 't01_06',
  truck_side_long: 't01_07',
  tractor_top: 't01_08',
  trailer_top: 't01_10',
  tram_top: 't01_12',
  trike_top: 't01_14',
  sidecar_moto: 't01_16',
  moto: 't01_17',
  veh_moto: 't01_17',
  wheeled_tractor_top: 't01_18',
  bicycle: 't02_01',
  bike: 't02_01',
  disabled_vehicle_top: 't02_02',
  pedicab: 't02_04',
  handcart: 't02_05',
  body: 't03_01',
  pedestrian: 't03_01',
  injured_body: 't03_02',
  corpse: 't03_03',
  livestock: 't04_01',
  injured_livestock: 't04_02',
  dead_livestock: 't04_03',
  traffic_light: 't06_01',
  bollard: 't06_05',
  barrier: 't06_05',
  prohibitory_sign: 't06_08',
  warning_sign: 't06_09',
  mandatory_sign: 't06_10',
  guide_sign: 't06_11',
  sign_board: 't06_11',
  tree_side: 't07_01',
  tree_top: 't07_02',
  tree: 't07_02',
  pole: 't07_08',
  debris_pile: 't07_14',
  debris: 't07_14',
  tire_roll: 't08_01',
  tire_skid: 't08_02',
  brake_mark: 't08_02',
  tire_press: 't08_03',
  tire_sideslip: 't08_04',
  scratch_mark: 't08_05',
  skid: 't08_05',
  blood: 't08_07',
  scatter: 't08_08',
  contact_point: 't09_01',
  north_marker: 't10_01',
  vehicle_car_top: 't01_03',
  vehicle_suv_top: 't01_03',
  vehicle_truck_top: 't01_05',
  vehicle_motorcycle_top: 't01_17',
  vehicle_bicycle_top: 't02_01',
  vehicle_bus_top: 't01_01',
  north_arrow: 't10_01',
  evidence_skid_mark: 't08_02',
  evidence_debris: 't07_14',
  person_standing: 't03_01',
}

export function resolveSymbolId(id: string): {
  symbolId: string
  legacySymbol: boolean
  mappedFrom?: string
} {
  if (GBT_SYMBOLS.some((s) => s.id === id)) return { symbolId: id, legacySymbol: false }
  const mapped = LEGACY_SYMBOL_ALIASES[id]
  if (mapped && GBT_SYMBOLS.some((s) => s.id === mapped)) {
    return { symbolId: mapped, legacySymbol: false, mappedFrom: id }
  }
  return { symbolId: id, legacySymbol: true }
}

export function assertGbtCatalogIntegrity(): { ok: boolean; errors: string[] } {
  const errors: string[] = []
  if (GBT_SYMBOLS.length !== 98) errors.push(\`expected 98 symbols, got \${GBT_SYMBOLS.length}\`)
  const ids = new Set<string>()
  for (const s of GBT_SYMBOLS) {
    if (ids.has(s.id)) errors.push(\`duplicate id \${s.id}\`)
    ids.add(s.id)
  }
  const dual = GBT_SYMBOLS.find((s) => s.id === 't08_02_dual_tire')
  if (!dual) errors.push('missing t08_02_dual_tire')
  else if (!dual.isExtraExample) errors.push('t08_02_dual_tire must be isExtraExample')
  return { ok: errors.length === 0, errors }
}
`

fs.mkdirSync('src/domain/drawing', { recursive: true })
fs.writeFileSync('src/domain/drawing/gbtSymbolCatalog.ts', out)
console.log('wrote catalog', symbols.length, 'pack', j.packVersion || j.version)
