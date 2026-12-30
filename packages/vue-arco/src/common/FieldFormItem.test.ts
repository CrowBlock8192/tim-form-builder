import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { useFormRenderer, type FieldNode, type FormRendererEmits, type FormRendererProps, type FormSchema } from '@tim-form/form-builder-vue'
import { arcoAdapter } from '../adapter.js'
import FieldFormItem from './FieldFormItem.vue'

const schemaOf = (node: FieldNode): FormSchema =>
  ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes: [node] }) as unknown as FormSchema

const Host = defineComponent({
  props: { node: { type: Object, required: true } },
  setup(props) {
    const rendererProps = { schema: schemaOf(props.node as FieldNode), modelValue: {}, services: {} } as unknown as FormRendererProps
    useFormRenderer(rendererProps, (() => {}) as FormRendererEmits, arcoAdapter)
    return () => h(FieldFormItem, { node: props.node as FieldNode })
  },
})

const mountItem = (node: FieldNode) => mount(Host, { props: { node } })

describe('FieldFormItem 标签兜底', () => {
  it('生产态 label 缺省回落类型显示名（B10 修订）', () => {
    const wrapper = mountItem({ kind: 'field', id: 'a', type: 'input' } as FieldNode)
    expect(wrapper.text()).toContain('输入框')
  })

  it('配置的 label 优先于类型显示名', () => {
    const wrapper = mountItem({ kind: 'field', id: 'a', type: 'input', label: '姓名' } as FieldNode)
    expect(wrapper.text()).toContain('姓名')
    expect(wrapper.text()).not.toContain('输入框')
  })

  it('hideLabel 显式隐藏时不回落', () => {
    const wrapper = mountItem({ kind: 'field', id: 'a', type: 'input', hideLabel: true } as FieldNode)
    expect(wrapper.text()).not.toContain('输入框')
  })
})
