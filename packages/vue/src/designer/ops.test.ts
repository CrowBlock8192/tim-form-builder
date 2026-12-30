import { describe, expect, it } from 'vitest'
import type { FormSchema } from '@tim-form/form-builder-core'
import { collectIds, findNodeById, insertAfter, patchNode, removeNode, replaceList } from './ops.js'

const field = (id: string) => ({ kind: 'field', id, type: 'input' })
const schema = (): FormSchema =>
  ({
    schemaVersion: 1,
    form: { layout: 'vertical' },
    nodes: [field('a'), field('b'), field('c')],
  }) as unknown as FormSchema

describe('patchNode', () => {
  it('浅合并目标节点，未修改节点保持引用相等', () => {
    const s0 = schema()
    const originalB = s0.nodes[1]
    const s1 = patchNode(s0, 'a', { label: '姓名' })
    expect(s1.nodes[0]).toMatchObject({ id: 'a', label: '姓名' })
    expect(s1.nodes[1]).toBe(originalB)
    expect(s0.nodes[0]).not.toHaveProperty('label')
  })

  it('缺 key 的 patch 无法删除已有属性（浅合并语义，删除需显式置 undefined）', () => {
    const s0 = patchNode(schema(), 'a', { label: '姓名' })
    const s1 = patchNode(s0, 'a', { type: 'textarea' })
    expect(s1.nodes[0]).toMatchObject({ label: '姓名', type: 'textarea' })
    const s2 = patchNode(s0, 'a', { label: undefined })
    expect(s2.nodes[0]?.label).toBeUndefined()
  })
})

describe('removeNode / insertAfter', () => {
  it('removeNode 按.id 移除且不修改原 Schema', () => {
    const s0 = schema()
    const s1 = removeNode(s0, 'b')
    expect(s1.nodes.map((n) => n.id)).toEqual(['a', 'c'])
    expect(s0.nodes.map((n) => n.id)).toEqual(['a', 'b', 'c'])
  })

  it('insertAfter(null) 追加到根列表末尾', () => {
    const s1 = insertAfter(schema(), null, field('x') as never)
    expect(s1.nodes[s1.nodes.length - 1]?.id).toBe('x')
  })

  it('insertAfter 在目标后插入', () => {
    const s1 = insertAfter(schema(), 'a', field('x') as never)
    expect(s1.nodes.map((n) => n.id)).toEqual(['a', 'x', 'b', 'c'])
  })
})

describe('replaceList / findNodeById / collectIds', () => {
  it('replaceList 整体替换列表（删除语义的容器替换通道）', () => {
    const s1 = replaceList(schema(), 'root', [field('x') as never])
    expect(s1.nodes.map((n) => n.id)).toEqual(['x'])
  })

  it('findNodeById 可深入栅格区域', () => {
    const grid = {
      kind: 'layout', id: 'g1', type: 'grid',
      regions: [{ id: 'g1-r0', span: 12, nodes: [field('inner')] }],
    }
    const s0 = { ...schema(), nodes: [grid] } as unknown as FormSchema
    expect(findNodeById(s0, 'inner')?.id).toBe('inner')
    expect(collectIds(s0.nodes)).toEqual(new Set(['g1', 'g1-r0', 'inner']))
  })
})
