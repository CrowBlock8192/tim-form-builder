import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import OptionsList from './OptionsList.vue'
import type { FieldNode } from '@tim-form/form-builder-vue'

const node = (extra: Partial<FieldNode> = {}): FieldNode =>
  ({ kind: 'field', id: 'a', type: 'radio', label: '单选', ...extra }) as FieldNode
const staticNode = (options: unknown[], extensions?: Record<string, unknown>): FieldNode =>
  node({ source: { kind: 'static', options } as FieldNode['source'], extensions: extensions as FieldNode['extensions'] })
const mountList = (n: FieldNode) => {
  const patch = vi.fn()
  return { wrapper: mount(OptionsList, { props: { node: n, patch } }), patch }
}
const lastPatch = (patch: ReturnType<typeof vi.fn>) => patch.mock.calls[patch.mock.calls.length - 1]?.[0] as Record<string, unknown>

describe('选项列表三态编辑', () => {
  it('静态模式渲染与增删改', async () => {
    const { wrapper, patch } = mountList(staticNode([{ label: '甲', value: '1' }, { label: '乙', value: '2' }]))
    expect(wrapper.findAll('.fb-option-row')).toHaveLength(2)
    expect((wrapper.find('.fb-option-row input').element as HTMLInputElement).value).toBe('甲')

    await wrapper.find('button.fb-option-row__add').trigger('click')
    expect(lastPatch(patch).source).toEqual({
      kind: 'static',
      options: [
        { label: '甲', value: '1' },
        { label: '乙', value: '2' },
        { label: '选项3', value: 'option 3' },
      ],
    })

    await wrapper.find('.fb-option-row .arco-btn').trigger('click')
    expect((lastPatch(patch).source as { options: unknown[] }).options).toHaveLength(1)

    await wrapper.find('.fb-option-row input').setValue('丙')
    expect((lastPatch(patch).source as { options: Array<{ label: string }> }).options[0]!.label).toBe('丙')
  })

  it('切模式写入 extensions 并保留其他扩展', async () => {
    const { wrapper, patch } = mountList(staticNode([{ label: '甲', value: '1' }], { arco: { prepend: '$' } }))
    const radios = wrapper.findAll('input[type="radio"]')
    expect(radios).toHaveLength(3)

    await radios[1]!.setValue(true)
    expect(lastPatch(patch).extensions).toEqual({ arco: { prepend: '$' }, dataSourceMode: 'json' })

    await radios[2]!.setValue(true)
    expect(lastPatch(patch).extensions).toEqual({ arco: { prepend: '$' }, dataSourceMode: 'remote' })
  })

  it('接口模式占位不改 source', () => {
    const { wrapper, patch } = mountList(staticNode([{ label: '甲', value: '1' }], { dataSourceMode: 'remote' }))
    expect(wrapper.find('.fb-editor-hint').text()).toContain('远程请求开发中')
    expect(wrapper.find('.fb-option-row').exists()).toBe(false)
    expect(patch).not.toHaveBeenCalled()
  })

  it('JSON 模式经 JsonArea 提交', async () => {
    const { wrapper, patch } = mountList(staticNode([], { dataSourceMode: 'json' }))
    const textarea = wrapper.find('textarea')
    await textarea.setValue('[{"label":"甲","value":"1"}]')
    await textarea.trigger('blur')
    expect(lastPatch(patch).source).toEqual({ kind: 'static', options: [{ label: '甲', value: '1' }] })

    await textarea.setValue('{bad')
    await textarea.trigger('blur')
    expect(wrapper.find('.fb-editor-error').exists()).toBe(true)
    expect(patch).toHaveBeenCalledTimes(1)
  })

  it('JSON 非数组透传', async () => {
    const { wrapper, patch } = mountList(staticNode([], { dataSourceMode: 'json' }))
    const textarea = wrapper.find('textarea')
    await textarea.setValue('{"a":1}')
    await textarea.trigger('blur')
    expect((lastPatch(patch).source as { options: unknown }).options).toEqual({ a: 1 })
  })

  it('provider 源不崩溃', async () => {
    const { wrapper, patch } = mountList(node({ source: { kind: 'provider', providerId: 'p1' } as FieldNode['source'] }))
    expect(wrapper.findAll('.fb-option-row')).toHaveLength(0)

    await wrapper.find('button.fb-option-row__add').trigger('click')
    const source = lastPatch(patch).source as { kind: string; options: unknown[] }
    expect(source.kind).toBe('static')
    expect(source.options).toHaveLength(1)
  })

  it('静态编辑器对非数组 options 不崩溃', async () => {
    const bad = node({
      source: { kind: 'static', options: { a: 1 } } as unknown as FieldNode['source'],
      extensions: { dataSourceMode: 'static' } as FieldNode['extensions'],
    })
    const { wrapper, patch } = mountList(bad)
    expect(wrapper.findAll('.fb-option-row')).toHaveLength(0)

    await wrapper.find('button.fb-option-row__add').trigger('click')
    const source = lastPatch(patch).source as { options: unknown[] }
    expect(source.options).toHaveLength(1)
  })

  it('非法模式回落静态', () => {
    const { wrapper } = mountList(staticNode([{ label: '甲', value: '1' }], { dataSourceMode: 'bogus' }))
    expect(wrapper.findAll('.fb-option-row')).toHaveLength(1)
  })
})
