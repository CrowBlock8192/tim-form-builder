import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import DefaultValueEditor from './DefaultValueEditor.vue'
import type { FieldNode } from '@tim-form/form-builder-vue'

const node = (extra: Partial<FieldNode> = {}): FieldNode =>
  ({ kind: 'field', id: 'a', type: 'radio', label: '单选', ...extra }) as FieldNode
const staticNode = (options: unknown[], extensions?: Record<string, unknown>): FieldNode =>
  node({ source: { kind: 'static', options } as FieldNode['source'], extensions: extensions as FieldNode['extensions'] })
const mountEditor = (n: FieldNode) => {
  const patch = vi.fn()
  return { wrapper: mount(DefaultValueEditor, { props: { node: n, patch } }), patch }
}
const lastPatch = (patch: ReturnType<typeof vi.fn>) => patch.mock.calls[patch.mock.calls.length - 1]?.[0] as Record<string, unknown>

describe('默认值编辑器', () => {
  it('静态模式为选项下拉', () => {
    const { wrapper } = mountEditor(staticNode([{ label: '甲', value: '1' }, { label: '乙', value: '2' }]))
    expect(wrapper.find('.arco-select').exists()).toBe(true)
  })

  it('接口模式退化为输入框', async () => {
    const { wrapper, patch } = mountEditor(staticNode([{ label: '甲', value: '1' }], { dataSourceMode: 'remote' }))
    expect(wrapper.find('.arco-select').exists()).toBe(false)
    const input = wrapper.find('input')
    expect(input.exists()).toBe(true)
    expect((input.element as HTMLInputElement).value).toBe('')

    await input.setValue('9')
    expect(lastPatch(patch).defaultValue).toBe('9')

    await input.setValue('')
    expect(lastPatch(patch).defaultValue).toBeUndefined()
  })

  it('非字符串默认值不崩溃', async () => {
    const { wrapper, patch } = mountEditor(node({
      source: { kind: 'static', options: [{ label: '甲', value: '1' }] } as FieldNode['source'],
      extensions: { dataSourceMode: 'remote' } as FieldNode['extensions'],
      defaultValue: 5,
    }))
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('')

    await wrapper.find('input').setValue('7')
    expect(lastPatch(patch).defaultValue).toBe('7')
  })
})
