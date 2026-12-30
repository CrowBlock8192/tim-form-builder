import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import FormRenderer from './FormRenderer.vue'
import type { FieldNode, FormSchema } from '@tim-form/form-builder-vue'

const field = (id: string, extra: Record<string, unknown> = {}): FieldNode =>
  ({ kind: 'field', id, type: 'input', label: id, ...extra }) as FieldNode
const schema = (nodes: FieldNode[]): FormSchema =>
  ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes }) as unknown as FormSchema
const hideB: FieldNode = field('b', {
  reactions: [{ watch: ['a'], when: { field: 'a', op: 'eq', value: 'hide' }, actions: [{ target: 'b', kind: 'setVisible', value: false }] }],
})

describe('联动端到端', () => {
  it('setVisible(false) → 目标视图从 DOM 消失；条件撤销后恢复', async () => {
    const wrapper = mount(FormRenderer, { props: { schema: schema([field('a', { defaultValue: 'hide' }), hideB]), modelValue: {} } })
    await nextTick()
    expect(wrapper.find('[data-fb-field="b"]').exists()).toBe(false)
    await wrapper.setProps({ modelValue: { a: 'show' } })
    await nextTick()
    expect(wrapper.find('[data-fb-field="b"]').exists()).toBe(true)
  })

  it('基础 hidden 与 setVisible(true) 并存仍隐藏', async () => {
    const wrapper = mount(FormRenderer, {
      props: {
        schema: schema([field('a'), field('b', { hidden: true, reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setVisible', value: true }] }] })]),
        modelValue: {},
      },
    })
    await nextTick()
    expect(wrapper.find('[data-fb-field="b"]').exists()).toBe(false)
  })

  it('setDisabled(true) → 控件禁用', async () => {
    const wrapper = mount(FormRenderer, {
      props: {
        schema: schema([field('a', { defaultValue: 'on' }), field('b', { reactions: [{ watch: ['a'], when: { field: 'a', op: 'eq', value: 'on' }, actions: [{ target: 'b', kind: 'setDisabled', value: true }] }] })]),
        modelValue: {},
      },
    })
    await nextTick()
    expect(wrapper.find('[data-fb-field="b"] input').attributes('disabled')).toBeDefined()
  })

  it('provider 字段视图消费集中选项表（初载经执行器发起）', async () => {
    const provider = vi.fn(async () => [{ label: '甲', value: 1 }])
    const wrapper = mount(FormRenderer, {
      props: {
        schema: schema([field('city', { type: 'select', source: { kind: 'provider', providerId: 'p1' } })]),
        modelValue: {},
        services: { providers: { p1: provider } },
      },
    })
    await nextTick()
    await Promise.resolve()
    await nextTick()
    expect(wrapper.find('[data-fb-field="city"]').exists()).toBe(true)
    expect(provider).toHaveBeenCalledTimes(1) // 初载由执行器统一发起（视图不再自行加载）
  })
})
