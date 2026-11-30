/** 符号 UI 分类 → 文档图层 id */

export const DEFAULT_CATEGORY_LAYERS = [
  { id: 'layer-traffic', name: '交通元素类', visible: true, locked: false, order: 0 },
  { id: 'layer-road', name: '道路类', visible: true, locked: false, order: 1 },
  { id: 'layer-safety', name: '安全设施类', visible: true, locked: false, order: 2 },
  { id: 'layer-land', name: '土地类', visible: true, locked: false, order: 3 },
  { id: 'layer-trace', name: '动态痕迹类', visible: true, locked: false, order: 4 },
  { id: 'layer-anno', name: '标注', visible: true, locked: false, order: 5 },
] as const

const LEGACY_LAYER_MAP: Record<string, string> = {
  'layer-symbol': 'layer-traffic',
  'layer-图符': 'layer-traffic',
}

export function migrateLayerId(layerId: string): string {
  return LEGACY_LAYER_MAP[layerId] ?? layerId
}

export function layerIdForSymbolUiCategory(uiCategory: string): string {
  switch (uiCategory) {
    case '机动车':
    case '非机动车':
    case '人体与牧畜':
    case '交通现象与其他':
      return 'layer-traffic'
    case '道路结构与功能':
      return 'layer-road'
    case '安全设施':
      return 'layer-safety'
    case '土地利用植被及地形':
      return 'layer-land'
    case '动态痕迹':
      return 'layer-trace'
    default:
      return 'layer-traffic'
  }
}
