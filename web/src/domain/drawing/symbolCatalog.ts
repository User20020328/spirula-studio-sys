/**
 * 兼容旧导入路径：消费方应优先使用 gbtSymbolCatalog。
 * public/scene-symbols 仅作迁移回退只读，不再作为主目录。
 */
import {
  GBT_SYMBOLS,
  GBT_UI_CATEGORIES,
  searchGbtSymbols,
  symbolsForUiCategory,
  type GbtSymbolMeta,
} from './gbtSymbolCatalog'

export type SceneSymbolMeta = GbtSymbolMeta

/** @deprecated 使用 GBT_UI_CATEGORIES */
export const SYMBOL_UI_GROUPS = GBT_UI_CATEGORIES.map((g) => ({
  key: g.key,
  label: g.label,
  categories: [g.key],
}))

/** @deprecated 使用 GBT_SYMBOLS */
export const SCENE_SYMBOLS: SceneSymbolMeta[] = GBT_SYMBOLS

export function symbolsForGroup(groupKey: string) {
  return symbolsForUiCategory(groupKey)
}

export { searchGbtSymbols, symbolsForUiCategory, GBT_SYMBOLS, GBT_UI_CATEGORIES }
