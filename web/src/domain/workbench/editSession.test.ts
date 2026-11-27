import { describe, expect, it } from 'vitest'
import { applyCombine, applyOp, createEditDocument, undoOp, type EditOp } from '@/domain/workbench/editOps'

describe('editSession ops', () => {
  it('combines selection modes', () => {
    const base = new Uint8Array(4)
    base[0] = 1
    const add = applyCombine(base, [1, 2], 'add')
    expect(add[0]).toBe(1)
    expect(add[1]).toBe(1)
    expect(add[2]).toBe(1)
  })

  it('undo delete op', () => {
    let doc = createEditDocument(3)
    const deleted = new Uint8Array(3)
    deleted[1] = 1
    const op: EditOp = { type: 'deleteIndices', deleted, label: 'del' }
    doc = applyOp(doc, op)
    expect(doc.deleted[1]).toBe(1)
    doc = undoOp(doc, op)
    expect(doc.deleted[1]).toBe(0)
  })
})