import { describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import { collectFields } from '@tim-form/form-builder-core'
import { evalCondition, useReactions } from './useReactions.js'
import type { FieldNode, FormSchema, JsonValue } from '@tim-form/form-builder-core'

const field = (id: string, extra: Record<string, unknown> = {}): FieldNode =>
  ({ kind: 'field', id, type: 'input', ...extra }) as FieldNode
const schema = (nodes: FieldNode[]): FormSchema =>
  ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes }) as unknown as FormSchema

describe('evalCondition', () => {
  const values = { s: 'x', n: 0, f: false, e: '', arr: [], nil: null }
  it('eq/ne 严格比较；in 数组成员；empty 判空（false/0 有值）', () => {
    expect(evalCondition({ field: 's', op: 'eq', value: 'x' }, values)).toBe(true)
    expect(evalCondition({ field: 's', op: 'ne', value: 'x' }, values)).toBe(false)
    expect(evalCondition({ field: 's', op: 'in', value: ['x', 'y'] }, values)).toBe(true)
    expect(evalCondition({ field: 'n', op: 'empty' }, values)).toBe(false)
    expect(evalCondition({ field: 'f', op: 'empty' }, values)).toBe(false)
    expect(evalCondition({ field: 'e', op: 'empty' }, values)).toBe(true)
    expect(evalCondition({ field: 'arr', op: 'empty' }, values)).toBe(true)
    expect(evalCondition({ field: 'nil', op: 'empty' }, values)).toBe(true)
    expect(evalCondition({ field: 'ghost', op: 'empty' }, values)).toBe(true)
  })
  it('all/any 递归组合', () => {
    const cond = { all: [{ field: 's', op: 'eq' as const, value: 'x' }, { any: [{ field: 'n', op: 'eq' as const, value: 1 }, { field: 'f', op: 'eq' as const, value: false }] }] }
    expect(evalCondition(cond, values)).toBe(true)
  })
})

describe('轮次与状态', () => {
  const setup = (nodes: FieldNode[], maxRounds?: number) => {
    const values = reactive<Record<string, JsonValue>>({})
    // 模拟渲染器 fillDefaults：条件在初始化轮即可见默认值
    for (const f of collectFields(nodes)) {
      if (f.defaultValue !== undefined) values[f.id] = f.defaultValue
    }
    const setValue = vi.fn((id: string, value: unknown, reason?: string) => { values[id] = value as JsonValue })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: {}, maxRounds })
    return { values, setValue, rt }
  }

  it('初始化执行一轮：when 为真 → target 进入隐藏/禁用集合', () => {
    const nodes = [
      field('a', { defaultValue: 'hide' }),
      field('b', { reactions: [{ watch: ['a'], when: { field: 'a', op: 'eq', value: 'hide' }, actions: [{ target: 'c', kind: 'setVisible', value: false }] }] }),
      field('c'),
    ]
    const { rt } = setup(nodes)
    expect(rt.reactionHidden.value.has('c')).toBe(true)
  })

  it('条件撤销回落：when 由真变假后集合清空（全量重算语义）', async () => {
    const nodes = [
      field('b', { defaultValue: 'x' }),
      field('c', { reactions: [{ watch: ['b'], when: { field: 'b', op: 'eq', value: 'x' }, actions: [{ target: 'c', kind: 'setVisible', value: false }] }] }),
    ]
    const { values, rt } = setup(nodes)
    expect(rt.reactionHidden.value.has('c')).toBe(true)
    values['b'] = 'changed'
    await nextTick()
    expect(rt.reactionHidden.value.has('c')).toBe(false)
  })

  it('hide-wins / disable-wins：同 target 反向动作并存时保守优先', () => {
    const nodes = [
      field('b'),
      field('c', { reactions: [
        { watch: ['b'], actions: [{ target: 'c', kind: 'setVisible', value: false }, { target: 'c', kind: 'setDisabled', value: false }] },
        { watch: ['b'], actions: [{ target: 'c', kind: 'setVisible', value: true }, { target: 'c', kind: 'setDisabled', value: true }] },
      ] }),
    ]
    const { rt } = setup(nodes)
    expect(rt.reactionHidden.value.has('c')).toBe(true)
    expect(rt.reactionDisabled.value.has('c')).toBe(true)
  })

  it('setValue 仅实际变化才写且 reason 为 linkage', () => {
    const nodes = [
      field('b', { defaultValue: 'x' }),
      field('c', { defaultValue: 'y', reactions: [{ watch: ['b'], actions: [{ target: 'c', kind: 'setValue', value: 'y' }] }] }),
    ]
    const { setValue } = setup(nodes)
    expect(setValue).not.toHaveBeenCalled()
  })

  it('联动写值传播：watch 目标被联动改写后触发下一条联动', async () => {
    const nodes = [
      field('a', { defaultValue: 'go' }),
      field('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setValue', value: 'B2' }] }] }),
      field('c', { reactions: [{ watch: ['b'], when: { field: 'b', op: 'eq', value: 'B2' }, actions: [{ target: 'c', kind: 'setDisabled', value: true }] }] }),
    ]
    const { rt } = setup(nodes)
    expect(rt.reactionDisabled.value.has('c')).toBe(true)
    expect(rt.reactionHidden.value.size).toBe(0)
  })

  it('互写循环常量赋值自然收敛：不 warn、状态稳定（上限为防御兜底）', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const nodes = [
      field('a', { defaultValue: 1, reactions: [{ watch: ['b'], actions: [{ target: 'a', kind: 'setValue', value: 1 }] }] }),
      field('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setValue', value: 2 }] }] }),
    ]
    const { values, rt } = setup(nodes)
    await nextTick()
    expect(values['b']).toBe(2)
    expect(rt.reactionHidden.value.size).toBe(0)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

const deferredProvider = () => {
  const calls: { params: unknown; values: unknown; signal: AbortSignal }[] = []
  const deferreds: { p: Promise<unknown>; resolve: (v: unknown) => void; reject: (e: Error) => void }[] = []
  const provider = vi.fn((params: unknown, values: unknown, signal: AbortSignal) => {
    calls.push({ params, values, signal })
    let resolve!: (v: unknown) => void; let reject!: (e: Error) => void
    const p = new Promise((res, rej) => { resolve = res; reject = rej })
    deferreds.push({ p, resolve, reject })
    return p
  })
  // 注入用强类型视图（mock 参数/返回类型与 FormServices.providers 结构兼容，仅为过 strict）
  const providerSvc = provider as unknown as NonNullable<import('@tim-form/form-builder-core').FormServices['providers']>[string]
  return { provider, providerSvc, calls, deferreds }
}
const providerNode = (id: string, extra: Record<string, unknown> = {}): FieldNode =>
  field(id, { source: { kind: 'provider', providerId: 'p1' }, ...extra })

describe('provider 编排', () => {
  it('初载：provider 字段挂载即调（含隐藏字段），options 落表', async () => {
    const dp = deferredProvider()
    const nodes = [
      providerNode('city', { hidden: true }),
      field('b'),
    ]
    const values = reactive<Record<string, JsonValue>>({})
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v as JsonValue })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.providerSvc } } })
    expect(rt.fieldOptions['city']!.loading.value).toBe(true)
    dp.deferreds[0]!.resolve([{ label: '甲', value: 1 }])
    await Promise.resolve()
    expect(rt.fieldOptions['city']!.options.value).toEqual([{ label: '甲', value: 1 }])
    expect(rt.fieldOptions['city']!.loading.value).toBe(false)
  })

  it('reloadOptions：watch 变化且激活 → 再次调用并落表', async () => {
    const dp = deferredProvider()
    const nodes = [
      field('region', { defaultValue: 'r1' }),
      providerNode('city', { reactions: [{ watch: ['region'], actions: [{ target: 'city', kind: 'reloadOptions', providerId: 'p1' }] }] }),
    ]
    // 初载 + region 变化各一次 → provider 至少 2 次调用
    const values = reactive<Record<string, JsonValue>>({ region: 'r1' })
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v as JsonValue })
    useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.providerSvc } } })
    await Promise.resolve()
    dp.deferreds.forEach((d) => d.resolve([]))
    await Promise.resolve()
    const before = dp.calls.length
    values['region'] = 'r2'
    await nextTick()
    await Promise.resolve()
    expect(dp.calls.length).toBeGreaterThan(before)
  })

  it('stale 丢弃：旧响应后到不落表、不触发失效清理', async () => {
    const dp = deferredProvider()
    const nodes = [
      field('region', { defaultValue: 'r1' }),
      providerNode('city', { defaultValue: 'old', reactions: [{ watch: ['region'], actions: [{ target: 'city', kind: 'reloadOptions', providerId: 'p1' }] }] }),
    ]
    const values = reactive<Record<string, JsonValue>>({ region: 'r1', city: 'old' })
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v as JsonValue })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.providerSvc } } })
    await Promise.resolve()
    values['region'] = 'r2'      // 第二次请求（seq=2）
    await nextTick()
    await Promise.resolve()
    dp.deferreds[1]!.resolve([{ label: '新', value: 'new' }])  // 新响应先回
    await Promise.resolve()
    const writes = setValue.mock.calls.length // 新响应的合法失效清理已发生（city='old' 不在新选项）
    dp.deferreds[0]!.resolve([{ label: '旧', value: 'gone' }]) // 旧响应后到（seq=1 < 2）
    await Promise.resolve()
    expect(rt.fieldOptions['city']!.options.value).toEqual([{ label: '新', value: 'new' }])
    expect(setValue.mock.calls.length).toBe(writes) // 旧响应不得再触发任何写值（清理）
  })

  it('reset / stop：abort 在飞请求，resolve 不落表', async () => {
    const dp = deferredProvider()
    const nodes = [providerNode('city')]
    const values = reactive<Record<string, JsonValue>>({})
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v as JsonValue })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.providerSvc } } })
    rt.stop()
    dp.deferreds[0]!.resolve([{ label: '甲', value: 1 }])
    await Promise.resolve()
    expect(dp.calls[0]!.signal.aborted).toBe(true)
    expect(rt.fieldOptions['city']!.options.value).toEqual([])
  })

  it('失败保留上次选项并记录 error；未注册 providerId 记 error', async () => {
    const dp = deferredProvider()
    const nodes = [
      providerNode('ok', { defaultValue: 'keep' }),
      providerNode('ghost', { source: { kind: 'provider', providerId: 'nope' } as FieldNode['source'] }),
    ]
    const values = reactive<Record<string, JsonValue>>({})
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v as JsonValue })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.providerSvc } } })
    await Promise.resolve()
    expect(rt.fieldOptions['ghost']!.error.value).toContain('未注册')
    dp.deferreds[0]!.resolve([{ label: '旧', value: 'keep' }])
    await Promise.resolve()
    dp.provider.mockImplementationOnce(() => Promise.reject(new Error('boom')))
    values['x'] = 1 // 任意值变化触发一次 reload 场景复杂；直接再发一次：改用 reset 重发初载
    rt.reset()
    await Promise.resolve()
    dp.deferreds[dp.deferreds.length - 1]!.reject(new Error('x'))
    await Promise.resolve()
    expect(rt.fieldOptions['ok']!.error.value).toContain('调用失败')
    expect(rt.fieldOptions['ok']!.options.value).toEqual([{ label: '旧', value: 'keep' }])
  })

  it('失效清理：单选值不在新选项 → setValue(undefined, linkage)；多选逐项过滤', async () => {
    const dp = deferredProvider()
    const nodes = [
      providerNode('city', { defaultValue: 'gone' }),
      providerNode('tags', { props: { multiple: true }, defaultValue: ['keep', 'gone'] }),
    ]
    const values = reactive<Record<string, JsonValue>>({ city: 'gone', tags: ['keep', 'gone'] })
    const setValue = vi.fn((id: string, v: unknown, reason?: string) => { values[id] = v as JsonValue })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.providerSvc } } })
    await Promise.resolve()
    dp.deferreds.forEach((d) => d.resolve([{ label: '甲', value: 'keep' }]))
    await Promise.resolve()
    expect(setValue).toHaveBeenCalledWith('city', undefined, 'linkage')
    expect(values['tags']).toEqual(['keep'])
  })
})

describe('评审修复', () => {
  it('watch 数组值字段：无关键入不误触发 reload（快照引用比对）', async () => {
    const dp = deferredProvider()
    const nodes = [
      field('arr', { defaultValue: [1, 2] }),
      providerNode('city', { reactions: [{ watch: ['arr'], actions: [{ target: 'city', kind: 'reloadOptions', providerId: 'p1' }] }] }),
    ]
    const values = reactive<Record<string, JsonValue>>({ arr: [1, 2] })
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v as JsonValue })
    useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.providerSvc } } })
    await Promise.resolve()
    dp.deferreds.forEach((d) => d.resolve([]))
    await Promise.resolve()
    const before = dp.calls.length
    values['other'] = 'x' // 无关键入：deep watch 触发但 arr 引用未变
    await nextTick()
    await Promise.resolve()
    expect(dp.calls.length).toBe(before)
  })

  it('数组值失效清理：级联路径全合法保留；多选含非法项逐项过滤', async () => {
    const dp = deferredProvider()
    const nodes = [
      providerNode('path', { defaultValue: ['p1', 'c1'] }),
      providerNode('tags', { props: { multiple: true }, defaultValue: ['keep', 'gone'] }),
    ]
    const values = reactive<Record<string, JsonValue>>({ path: ['p1', 'c1'], tags: ['keep', 'gone'] })
    const setValue = vi.fn((id: string, v: unknown, reason?: string) => { values[id] = v as JsonValue })
    useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.providerSvc } } })
    await Promise.resolve()
    const tree = [{ label: '省', value: 'p1', children: [{ label: '市', value: 'c1' }] }, { label: '甲', value: 'keep' }]
    dp.deferreds.forEach((d) => d.resolve(tree))
    await Promise.resolve()
    expect(setValue).not.toHaveBeenCalledWith('path', undefined, 'linkage') // 路径数组逐项全合法 → 不清理
    expect(values['path']).toEqual(['p1', 'c1'])
    expect(values['tags']).toEqual(['keep']) // 非法项过滤
  })
})
