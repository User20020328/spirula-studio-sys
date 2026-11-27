import {
  GBT_SYMBOL_LIBRARY_ID,
  GBT_SYMBOL_LIBRARY_VERSION,
  resolveSymbolId,
} from './gbtSymbolCatalog'
import { DEFAULT_PAPER_LINE_WIDTH_B_MM } from './lineStyles'
import type { DrawingDocument, DrawingObject, SymbolObject } from './types'
import { createEmptyDrawing } from './types'

/** 将任意已存文档升到 v2：符号别名映射、库字段、纸面线宽默认值。 */
export function migrateDrawingDocument(raw: DrawingDocument | Record<string, unknown>): DrawingDocument {
  const base =
    raw && typeof raw === 'object' && 'id' in raw && 'reportId' in raw
      ? (raw as DrawingDocument)
      : createEmptyDrawing(String((raw as { reportId?: string })?.reportId ?? 'unknown'), 'drawing-migrated')

  const objects = (base.objects ?? []).map((obj) => migrateObject(obj))

  return {
    ...base,
    version: 2,
    symbolLibraryId: base.symbolLibraryId ?? GBT_SYMBOL_LIBRARY_ID,
    symbolLibraryVersion: base.symbolLibraryVersion ?? GBT_SYMBOL_LIBRARY_VERSION,
    paperLineWidthBMm: base.paperLineWidthBMm ?? DEFAULT_PAPER_LINE_WIDTH_B_MM,
    objects,
    updatedAt: base.updatedAt || new Date().toISOString(),
  }
}

function migrateObject(obj: DrawingObject): DrawingObject {
  if (obj.type !== 'symbol') return obj
  const resolved = resolveSymbolId(obj.symbolId)
  const next: SymbolObject = {
    ...obj,
    symbolId: resolved.symbolId,
    legacySymbol: resolved.legacySymbol ? true : obj.legacySymbol,
  }
  return next
}
