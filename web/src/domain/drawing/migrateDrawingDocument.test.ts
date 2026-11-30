import { describe, expect, it } from 'vitest'
import { migrateDrawingDocument } from './migrateDrawingDocument'
import { createEmptyDrawing, type DrawingDocument } from './types'
import { GBT_SYMBOL_LIBRARY_ID } from './gbtSymbolCatalog'

describe('migrateDrawingDocument', () => {
  it('upgrades v1 docs and remaps symbol ids', () => {
    const v1 = createEmptyDrawing('r1', 'd1') as DrawingDocument
    // simulate legacy payload
    const legacy = {
      ...v1,
      version: 1 as const,
      symbolLibraryId: undefined,
      paperLineWidthBMm: undefined,
      objects: [
        {
          id: 's1',
          type: 'symbol' as const,
          layerId: 'layer-symbol',
          symbolId: 'vehicle_car_top',
          width: 80,
          height: 80,
          transform: { x: 10, y: 10, rotation: 0, scaleX: 1, scaleY: 1 },
          style: { stroke: '#111', strokeWidth: 2, fill: 'none', opacity: 1 },
        },
        {
          id: 's2',
          type: 'symbol' as const,
          layerId: 'layer-symbol',
          symbolId: 'totally_unknown_symbol',
          width: 40,
          height: 40,
          transform: { x: 20, y: 20, rotation: 0, scaleX: 1, scaleY: 1 },
          style: { stroke: '#111', strokeWidth: 2, fill: 'none', opacity: 1 },
        },
      ],
    }

    const next = migrateDrawingDocument(legacy)
    expect(next.version).toBe(2)
    expect(next.symbolLibraryId).toBe(GBT_SYMBOL_LIBRARY_ID)
    expect(next.paperLineWidthBMm).toBe(0.5)
    const mapped = next.objects.find((o) => o.id === 's1')
    const unknown = next.objects.find((o) => o.id === 's2')
    expect(mapped && mapped.type === 'symbol' && mapped.symbolId).toBe('t01_03')
    expect(unknown && unknown.type === 'symbol' && unknown.legacySymbol).toBe(true)
    expect(mapped?.layerId).toBe('layer-traffic')
    expect(next.layers.some((l) => l.id === 'layer-traffic' && l.name === '交通元素类')).toBe(true)
    expect(next.layers.some((l) => l.id === 'layer-safety')).toBe(true)
  })

  it('round-trips empty v2 document fields', () => {
    const doc = createEmptyDrawing('r', 'd')
    const again = migrateDrawingDocument(doc)
    expect(again.version).toBe(2)
    expect(again.symbolLibraryId).toBe(doc.symbolLibraryId)
    expect(JSON.parse(JSON.stringify(again)).objects).toEqual([])
  })
})
