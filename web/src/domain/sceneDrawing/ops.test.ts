import { describe, expect, it } from 'vitest'
import { applySceneOp, invertSceneOp } from './ops'
import { createEmptySceneDrawing, DEFAULT_SCENE_STYLE } from './types'

describe('scene drawing ops round-trip', () => {
  it('add/remove and serialize', () => {
    const doc = createEmptySceneDrawing('r1', 'd1', 'real_scene')
    const obj = {
      id: 'dim-1',
      type: 'dimension' as const,
      layerId: 'layer-measure',
      a: { x: 0, y: 0 },
      b: { x: 40, y: 0 },
      valueSource: 'schematic' as const,
      unit: 'm' as const,
      endpointStyle: 'arrow' as const,
      style: DEFAULT_SCENE_STYLE,
    }
    const op = { type: 'addObject' as const, object: obj }
    const next = applySceneOp(doc, op)
    expect(next.objects).toHaveLength(1)
    const json = JSON.parse(JSON.stringify(next)) as typeof next
    expect(json.documentKind).toBe('scene')
    expect(json.objects[0].type).toBe('dimension')
    const back = applySceneOp(next, invertSceneOp(doc, op))
    expect(back.objects).toHaveLength(0)
  })
})
