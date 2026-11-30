import {
  GBT_SYMBOL_LIBRARY_ID,
  GBT_SYMBOL_LIBRARY_VERSION,
  resolveSymbolId,
} from './gbtSymbolCatalog'
import { DEFAULT_CATEGORY_LAYERS, migrateLayerId } from './layerMapping'
import { DEFAULT_PAPER_LINE_WIDTH_B_MM } from './lineStyles'
import type { DrawingDocument, DrawingLayer, DrawingObject, SymbolObject } from './types'
import { createEmptyDrawing } from './types'

/** 将任意已存文档升到 v2：符号别名映射、库字段、纸面线宽默认值、分类图层。 */
export function migrateDrawingDocument(raw: DrawingDocument | Record<string, unknown>): DrawingDocument {
  const base =
    raw && typeof raw === 'object' && 'id' in raw && 'reportId' in raw
      ? (raw as DrawingDocument)
      : createEmptyDrawing(String((raw as { reportId?: string })?.reportId ?? 'unknown'), 'drawing-migrated')

  const objects = (base.objects ?? []).map((obj) => migrateObject(obj))
  const layers = migrateLayers(base.layers)

  return {
    ...base,
    version: 2,
    symbolLibraryId: base.symbolLibraryId ?? GBT_SYMBOL_LIBRARY_ID,
    symbolLibraryVersion: base.symbolLibraryVersion ?? GBT_SYMBOL_LIBRARY_VERSION,
    paperLineWidthBMm: base.paperLineWidthBMm ?? DEFAULT_PAPER_LINE_WIDTH_B_MM,
    layers,
    objects,
    updatedAt: base.updatedAt || new Date().toISOString(),
  }
}

function migrateObject(obj: DrawingObject): DrawingObject {
  const layerId = migrateLayerId(obj.layerId)
  if (obj.type !== 'symbol') {
    return layerId === obj.layerId ? obj : { ...obj, layerId }
  }
  const resolved = resolveSymbolId(obj.symbolId)
  const next: SymbolObject = {
    ...obj,
    layerId,
    symbolId: resolved.symbolId,
    legacySymbol: resolved.legacySymbol ? true : obj.legacySymbol,
  }
  return next
}

function migrateLayers(existing: DrawingLayer[] | undefined): DrawingLayer[] {
  const byId = new Map((existing ?? []).map((l) => [migrateLayerId(l.id), l]))
  const result: DrawingLayer[] = DEFAULT_CATEGORY_LAYERS.map((def) => {
    const prev = byId.get(def.id)
    if (!prev) return { ...def }
    return {
      id: def.id,
      name: def.name,
      visible: prev.visible,
      locked: prev.locked,
      order: def.order,
    }
  })
  // keep any custom layers not in the standard set
  for (const layer of existing ?? []) {
    const id = migrateLayerId(layer.id)
    if (result.some((l) => l.id === id)) continue
    result.push({ ...layer, id, order: result.length })
  }
  return result
}
