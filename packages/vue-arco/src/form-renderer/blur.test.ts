import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import FormRenderer from './FormRenderer.vue'
import type { FieldNode, FormSchema } from '@tim-form/form-builder-vue'

const schema = (field: Partial<FieldNode>): FormSchema =>
  ({
    schemaVersion: 1,
    form: { layout: 'vertical' },
    nodes: [{ kind: 'field', id: 'email', type: 'input', label: '邮箱', ...field }],
  }) as unknown as FormSchema

const mountRenderer = (field: Partial<FieldNode> = {}) =>
  mount(FormRenderer, { props: { schema: schema(field), modelValue: {} } })

const message = (wrapper: ReturnType<typeof mountRenderer>) =>
  wrapper.find('.fb-form-item__message').text().trim()

describe('blur 触发校验链（渲染器集成）', () => {
  it('必填字段失焦报错，改对后现场消除', async () => {
    const wrapper = mountRenderer({ required: true })
    expect(wrapper.find('.fb-form-item__message').exists()).toBe(false)

    await wrapper.find('input').trigger('focusout')
    await flushPromises()
    expect(message(wrapper)).toContain('必填')

    await wrapper.find('input').setValue('a@b.co')
    await flushPromises()
    expect(wrapper.find('.fb-form-item__message').exists()).toBe(false)
    wrapper.unmount()
  })

  it('change-only 规则在 blur 时机不执行（触发时机过滤）', async () => {
    const wrapper = mountRenderer({ rules: [{ type: 'email', trigger: ['change'], message: '邮箱格式不正确' }] })
    await wrapper.find('input').setValue('not-email')
    await flushPromises()
    await wrapper.find('input').trigger('focusout')
    await flushPromises()
    expect(wrapper.find('.fb-form-item__message').exists()).toBe(false)
    wrapper.unmount()
  })

  it('blur 规则在失焦时执行', async () => {
    const wrapper = mountRenderer({ rules: [{ required: true, trigger: ['blur'], message: '失焦必填' }] })
    await wrapper.find('input').trigger('focusout')
    await flushPromises()
    expect(message(wrapper)).toBe('失焦必填')
    wrapper.unmount()
  })
})
