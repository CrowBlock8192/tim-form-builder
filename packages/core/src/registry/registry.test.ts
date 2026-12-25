import { describe, expect, it } from 'vitest'
import { builtinTypes, builtinTypeNames, createNode } from './index.js'
import type { FieldNode, LayoutNode } from '../schema/types.js'

describe('createNode 默认工厂', () => {
  it('按注册表生成全新节点（id/类型/kind）', () => {
    const node = createNode('input', 'n1', builtinTypes['input']!)
    expect(node.id).toBe('n1')
    expect(node.type).toBe('input')
    expect(node.kind).toBe('field')
  })

  it('select 默认节点带静态选项数据源', () => {
    const node = createNode('select', 'n2', builtinTypes['select']!) as FieldNode
    expect(node.source).toMatchObject({ kind: 'static' })
    expect(node.source?.options).toHaveLength(2)
    expect(node.source?.options?.[0]).toMatchObject({ label: '下拉选项1', value: '下拉选项 1' })
  })

  it('grid 默认节点带两列区域', () => {
    const node = createNode('grid', 'n3', builtinTypes['grid']!) as LayoutNode
    expect(node.kind).toBe('layout')
    expect(node.regions).toHaveLength(2)
    expect(node.regions?.every((r) => r.span === 12 && r.nodes.length === 0)).toBe(true)
  })

  it('内置类型共 18 类', () => {
    expect(builtinTypeNames).toHaveLength(18)
  })
})
