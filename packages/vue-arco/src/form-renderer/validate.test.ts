import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import FormRenderer from './FormRenderer.vue'
import type { FieldNode, FormSchema } from '@tim-form/form-builder-vue'

const field = (extra: Partial<FieldNode>): FieldNode =>
  ({ kind: 'field', id: 'name', type: 'input', label: '姓名', ...extra }) as FieldNode

const schema = (nodes: FieldNode[]): FormSchema =>
  ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes }) as unknown as FormSchema

const mountRenderer = (props: Record<string, unknown>) =>
  mount(FormRenderer, { props: { schema: schema([field({})]), ...props } })

/** 取列表末项（替代 Array.prototype.at，包 lib 为 ES2020）。 */
const lastOf = <T>(list: T[] | undefined): T | undefined => (list ? list[list.length - 1] : undefined)

describe('提交校验（validate）', () => {
  it('必填未填：issues-change 发全部问题，valid 为 false 且文案就地展示', async () => {
    const wrapper = mountRenderer({ modelValue: {}, schema: schema([field({ required: true })]) })
    const result = await wrapper.vm.validate()
    expect(result.valid).toBe(false)
    expect(result.issues[0]).toMatchObject({ fieldId: 'name', code: 'rule.required' })
    const last = lastOf(wrapper.emitted('issues-change'))?.[0]
    expect(last).toEqual(result.issues)
    expect(wrapper.find('.fb-form-item__message').text()).toContain('必填')
  })

  it('改对后 validate 通过，问题清空', async () => {
    const wrapper = mountRenderer({ modelValue: {}, schema: schema([field({ required: true })]) })
    await wrapper.vm.validate()
    wrapper.find('input').setValue('张三')
    const result = await wrapper.vm.validate()
    expect(result.valid).toBe(true)
    expect(wrapper.find('.fb-form-item__message').exists()).toBe(false)
  })

  it('validate(fieldIds) 只保留指定字段的问题', async () => {
    const nodes = [field({ required: true }), { ...field({ required: true }), id: 'other' }] as FieldNode[]
    const wrapper = mount(FormRenderer, { props: { schema: schema(nodes), modelValue: {} } })
    const result = await wrapper.vm.validate(['name'])
    expect(result.issues.map((i) => i.fieldId)).toEqual(['name'])
  })

  it('upload 字段未注入 services.upload 报配置错误（不发起请求）', async () => {
    const uploadNode = { kind: 'field', id: 'file', type: 'upload', label: '附件' } as FieldNode
    const wrapper = mountRenderer({ modelValue: {}, schema: schema([uploadNode]) })
    const result = await wrapper.vm.validate()
    expect(result.valid).toBe(false)
    expect(result.issues[0]).toMatchObject({ fieldId: 'file', code: 'service.upload.missing' })
    expect(wrapper.text()).toContain('上传服务未注入')
  })

  it('注入 services.upload 后不再报配置错误（上传视图正常渲染）', async () => {
    const uploadNode = { kind: 'field', id: 'file', type: 'upload', label: '附件' } as FieldNode
    const wrapper = mountRenderer({ modelValue: {}, schema: schema([uploadNode]), services: { upload: async () => ({ name: 'a', url: 'u' }) } })
    const result = await wrapper.vm.validate()
    expect(result.valid).toBe(true)
    expect(wrapper.find('.arco-alert-error').exists()).toBe(false)
    expect(wrapper.find('.fb-upload').exists()).toBe(true)
  })
})

describe('默认值初始化', () => {
  it('缺省字段写入默认值并发出 update:modelValue 与 change(init)', async () => {
    const wrapper = mountRenderer({
      schema: schema([field({ defaultValue: '李四' })]),
      modelValue: {},
    })
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.[0]?.[0]).toEqual({ name: '李四' })
    const change = wrapper.emitted('change')?.[0]?.[0] as { reason: string; fieldId?: string }
    expect(change).toMatchObject({ reason: 'init', fieldId: 'name' })
  })

  it('已有值（0/false/空串）不被默认值覆盖', async () => {
    const wrapper = mount(FormRenderer, {
      props: {
        schema: schema([
          field({ defaultValue: '李四' }),
          { ...field({ defaultValue: '有值' }), id: 'kept' } as FieldNode,
        ]),
        modelValue: { kept: '' },
      },
    })
    await flushPromises()
    const values = lastOf(wrapper.emitted('update:modelValue'))?.[0] as Record<string, unknown>
    expect(values).toEqual({ name: '李四', kept: '' })
  })
})

describe('reset 与 setFieldValues', () => {
  it('reset 清空问题并恢复默认值，发出 reset change', async () => {
    const wrapper = mountRenderer({
      schema: schema([field({ required: true, defaultValue: '' })]),
      modelValue: {},
    })
    await wrapper.vm.validate()
    expect(wrapper.find('.fb-form-item__message').exists()).toBe(true)

    await wrapper.vm.reset()
    await flushPromises()
    const values = lastOf(wrapper.emitted('update:modelValue'))?.[0] as Record<string, unknown>
    expect(values).toEqual({ name: '' })
    expect(wrapper.find('.fb-form-item__message').exists()).toBe(false)
    const reasons = wrapper.emitted('change')?.map((a) => (a[0] as { reason: string }).reason) ?? []
    expect(reasons).toContain('reset')
    // reset 末尾对回填默认值的字段逐个补发 change(init)
    expect(lastOf(reasons)).toBe('init')
  })

  it('setFieldValues 合并写入并发出 change', async () => {
    const wrapper = mountRenderer({ modelValue: { name: '初始' } })
    wrapper.vm.setFieldValues({ name: '程序赋值' })
    await flushPromises()
    expect((lastOf(wrapper.emitted('update:modelValue'))?.[0] as Record<string, unknown>).name).toBe('程序赋值')
    expect(wrapper.emitted('change')).toHaveLength(1)
  })
})
