import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { SchemaIssueCode, type FormNode, type FormSchema } from '@tim-form/form-builder-core'
import type { AdapterDefinition } from '../adapters/types.js'
import { useFormDesigner } from './useFormDesigner.js'
import type { FormDesignerEmits, FormDesignerProps } from './types.js'

const field = (id: string, type = 'input'): FormNode =>
  ({ kind: 'field', id, type }) as FormNode

const gridSchema = (): FormSchema =>
  ({
    schemaVersion: 1,
    form: { layout: 'vertical' },
    nodes: [
      field('a'),
      {
        kind: 'layout', id: 'g1', type: 'grid',
        regions: [
          { id: 'g1-r0', span: 12, nodes: [field('inner0')] },
          { id: 'g1-r1', span: 12, nodes: [] },
        ],
      },
    ],
  }) as unknown as FormSchema

/** 宿主组件：为 composable 提供 setup 上下文（provide），并转发 emit 供断言。 */
let designer: ReturnType<typeof useFormDesigner> | undefined
let adapterArg: AdapterDefinition | undefined
const Host = defineComponent({
  props: { schema: { type: Object, required: true } },
  setup(props, { emit }) {
    designer = useFormDesigner(props as FormDesignerProps, emit as FormDesignerEmits, adapterArg)
    return () => h('div')
  },
})

const mountDesigner = (schema: FormSchema = gridSchema(), adapter?: AdapterDefinition) => {
  adapterArg = adapter
  const wrapper = mount(Host, { props: { schema } })
  return { wrapper, d: designer! }
}

const updates = (wrapper: ReturnType<typeof mount>): FormSchema[] =>
  wrapper.emitted('update:schema')?.map((args) => args[0] as FormSchema) ?? []

/** 取列表末项（替代 Array.prototype.at，包 lib 为 ES2020）。 */
const last = <T>(list: T[]): T | undefined => list[list.length - 1]

const idsOf = (schema: FormSchema) => schema.nodes.map((n) => n.id)
const collectAllIds = (nodes: FormNode[], into: string[] = []): string[] => {
  for (const n of nodes) {
    into.push(n.id)
    if (n.kind === 'layout') {
      for (const r of n.regions) {
        into.push(r.id)
        collectAllIds(r.nodes, into)
      }
    }
  }
  return into
}

describe('update:schema 受控契约', () => {
  it('addNode 发出新快照、选中新增节点，且不修改传入 Schema', () => {
    const initial = gridSchema()
    const { wrapper, d } = mountDesigner(initial)
    d.addNode('input', null)
    const updatesList = updates(wrapper)
    expect(updatesList).toHaveLength(1)
    expect(idsOf(updatesList[0]!)).toHaveLength(3)
    expect(idsOf(initial)).toEqual(['a', 'g1'])
    expect(d.selectedId.value).not.toBeNull()
    expect(collectAllIds(updatesList[0]!.nodes)).toContain(d.selectedId.value ?? '')
  })

  it('patchNodeById 更新目标节点属性（选中与列表不变）', () => {
    const { wrapper, d } = mountDesigner()
    d.select('a')
    d.patchNodeById('a', { label: '姓名' })
    const next = last(updates(wrapper))!
    expect((next.nodes[0] as { label?: string }).label).toBe('姓名')
  })
})

describe('复制 ID 唯一', () => {
  it('cloneNodeById 副本插在原节点后，全树 id（含嵌套）不与原树冲突', () => {
    const { wrapper, d } = mountDesigner()
    d.cloneNodeById('g1')
    const next = updates(wrapper)[0]!
    expect(idsOf(next)).toEqual(['a', 'g1', expect.not.stringMatching(/^(a|g1)$|^(inner0|g1-r[01])$/)])
    const copy = next.nodes[2]!
    expect(copy.id).not.toBe('g1')
    expect(collectAllIds([copy]).filter((id) => /^(g1|g1-r0|g1-r1|inner0|a)$/.test(id))).toEqual([])
    expect(collectAllIds(next.nodes)).toHaveLength(new Set(collectAllIds(next.nodes)).size)
  })

  it('复制字段后副本 id 唯一且 props 深拷贝', () => {
    const schemaWithProps = {
      ...gridSchema(),
      nodes: [{ ...field('a'), props: { placeholder: '请输入' } }],
    } as unknown as FormSchema
    const { wrapper, d } = mountDesigner(schemaWithProps)
    d.cloneNodeById('a')
    const next = updates(wrapper)[0]!
    const copy = next.nodes[1]!
    expect(copy.id).not.toBe('a')
    expect((copy as { props?: Record<string, unknown> }).props).toEqual({ placeholder: '请输入' })
    expect((copy as { props?: Record<string, unknown> }).props).not.toBe(next.nodes[0])
  })
})

describe('删除与排序', () => {
  it('removeNodeById 删除嵌套节点，删除选中节点后清空选中', () => {
    const { wrapper, d } = mountDesigner()
    d.select('inner0')
    d.removeNodeById('inner0')
    const next = last(updates(wrapper))!
    const g1 = next.nodes[1] as { regions: { nodes: FormNode[] }[] }
    expect(g1.regions[0]?.nodes).toEqual([])
    expect(d.selectedId.value).toBeNull()
  })

  it('moveInList 根列表排序（嵌套列表按区域 id 定位）', () => {
    const { wrapper, d } = mountDesigner()
    d.moveInList('root', 1, 0)
    expect(idsOf(last(updates(wrapper))!)).toEqual(['g1', 'a'])
    // 同位移动不改变顺序，仍发出内容一致的快照（实现不短路，UI 层不会发出同位拖放）
    d.moveInList('g1-r0', 0, 0)
    expect(idsOf(last(updates(wrapper))!)).toEqual(['g1', 'a'])
  })

  it('insertIntoList 向嵌套区域插入节点', () => {
    const { wrapper, d } = mountDesigner()
    d.insertIntoList('g1-r1', field('x'), 0)
    const g1 = last(updates(wrapper))!.nodes[1] as { regions: { id: string; nodes: FormNode[] }[] }
    expect(g1.regions[1]?.nodes.map((n) => n.id)).toEqual(['x'])
  })
})

describe('撤销/重做', () => {
  it('宿主深 ref 经 v-model 回传代理对象时，撤销历史不被重置', async () => {
    // 浏览器实测缺陷复现：宿主以深 ref 持有 Schema 并经 v-model:schema 回传时，
    // 回传值是响应式代理而非原始对象，与设计器内部快照身份不一致，
    // watch 的 `schema !== top` 分支误清历史，undo 表现为永远无效。
    // unknown 断开递归树类型（TS2589，见 useFormDesigner 同款注记）；运行时仍是深 ref 代理
    const host = ref(gridSchema() as unknown)
    adapterArg = undefined
    const wrapper = mount(Host, { props: { schema: host.value as FormSchema } })
    const d = designer!
    // 模拟 v-model 回环：把每次 update:schema 写回宿主 ref，再回传 props
    const echo = async () => {
      const lastValue = last(updates(wrapper))
      if (lastValue && lastValue !== host.value) {
        host.value = lastValue
        await wrapper.setProps({ schema: host.value as FormSchema })
        await nextTick()
      }
    }

    d.addNode('input', null)
    await echo()
    expect(idsOf(host.value as FormSchema)).toHaveLength(3)

    d.handle.undo()
    await echo()
    expect(idsOf(host.value as FormSchema)).toEqual(idsOf(gridSchema()))
  })

  it('undo 依次回退快照，redo 重放；边界不再发射事件', () => {
    const { wrapper, d } = mountDesigner()
    d.addNode('input', null)
    d.addNode('input', null)
    const afterTwo = last(updates(wrapper))!
    expect(updates(wrapper)).toHaveLength(2)

    d.handle.undo()
    expect(updates(wrapper)).toHaveLength(3)
    d.handle.undo()
    const backToInitial = last(updates(wrapper))!
    expect(idsOf(backToInitial)).toEqual(idsOf(wrapper.props('schema') as FormSchema))

    d.handle.undo()
    expect(updates(wrapper)).toHaveLength(4)
    d.handle.redo()
    d.handle.redo()
    expect(idsOf(last(updates(wrapper))!)).toEqual(idsOf(afterTwo))
    d.handle.redo()
    expect(updates(wrapper)).toHaveLength(6)
  })
})

describe('导入与重置', () => {
  it('importSchema 拒绝非法 JSON 与结构错误，合法 Schema 应用并清空选中', () => {
    const { wrapper, d } = mountDesigner()
    expect(d.handle.importSchema('{bad json').ok).toBe(false)
    const dup = JSON.stringify(gridSchema()) + ''
    const bad = dup.replace('"nodes":[', '"nodes":[{"kind":"field","id":"a","type":"input"},')
    const rejected = d.handle.importSchema(bad)
    expect(rejected.ok).toBe(false)
    expect(rejected.issues.length).toBeGreaterThan(0)
    expect(updates(wrapper)).toHaveLength(0)

    const good = JSON.stringify({ schemaVersion: 1, form: { layout: 'vertical' }, nodes: [field('n1')] })
    expect(d.handle.importSchema(good).ok).toBe(true)
    expect(idsOf(last(updates(wrapper))!)).toEqual(['n1'])
    expect(d.selectedId.value).toBeNull()
  })

  it('resetSchema 清空节点并清空选中', () => {
    const { wrapper, d } = mountDesigner()
    d.select('a')
    d.resetSchema()
    expect(last(updates(wrapper))!.nodes).toEqual([])
    expect(d.selectedId.value).toBeNull()
  })
})

describe('适配器命名空间声明', () => {
  const nsNode = (id: string, ns: string): FormNode =>
    ({ kind: 'field', id, type: 'input', extensions: { [ns]: { keep: true } } }) as FormNode
  const nsSchema = (): FormSchema =>
    ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes: [nsNode('ns1', 'mock'), nsNode('ns2', 'other')] }) as unknown as FormSchema
  const unknownNsPaths = (issues: { code: string; path: string }[]) =>
    issues.filter((i) => i.code === SchemaIssueCode.ExtensionUnknownNamespace).map((i) => i.path)

  it('handle.validateSchema 放行适配器声明的命名空间，未声明的仍告警', () => {
    const { d } = mountDesigner(nsSchema(), { name: 'mock', namespaces: ['mock'] })
    expect(unknownNsPaths(d.handle.validateSchema())).toEqual(['/nodes/1/extensions/other'])
  })

  it('importSchema 放行声明命名空间，未声明的仍告警', () => {
    const { d } = mountDesigner(nsSchema(), { name: 'mock', namespaces: ['mock'] })
    const result = d.handle.importSchema(JSON.stringify(nsSchema()))
    expect(result.ok).toBe(true)
    expect(unknownNsPaths(result.issues)).toEqual(['/nodes/1/extensions/other'])
  })

  it('未传适配器时维持缺省行为（仅 legacy 放行）', () => {
    const { d } = mountDesigner(nsSchema())
    expect(unknownNsPaths(d.handle.validateSchema())).toEqual(['/nodes/0/extensions/mock', '/nodes/1/extensions/other'])
  })
})
