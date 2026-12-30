import { describe, expect, it } from 'vitest'
import { defineComponent, h, inject, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import type { FieldNode, FormSchema } from '@tim-form/form-builder-core'
import { rendererKey, type RendererContext } from './context.js'
import { useFormRenderer } from './useFormRenderer.js'
import type { FormRendererEmits, FormRendererProps } from './types.js'

const uploadNode: FieldNode = { kind: 'field', id: 'file', type: 'upload', label: '附件' } as FieldNode
const schema = (nodes: FieldNode[]): FormSchema =>
  ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes }) as unknown as FormSchema

let ctx: RendererContext | undefined
const StatusProbe = defineComponent({
  setup() {
    ctx = inject(rendererKey)
    return () => null
  },
})

let renderer: ReturnType<typeof useFormRenderer> | undefined
const Host = defineComponent({
  props: { schema: { type: Object, required: true }, modelValue: { type: Object, default: () => ({}) }, services: { type: Object, default: undefined } },
  emits: ['update:modelValue', 'change', 'uploading-change', 'issues-change'],
  setup(props, { emit }) {
    renderer = useFormRenderer(props as unknown as FormRendererProps, emit as FormRendererEmits)
    return () => h(StatusProbe)
  },
})

const mountRenderer = () => {
  const wrapper = mount(Host, {
    props: {
      schema: schema([uploadNode]),
      modelValue: {},
      services: { upload: async () => ({ name: 'a', url: 'u' }) },
    },
  })
  return { wrapper, handle: renderer!.handle, context: ctx! }
}

describe('上传状态登记与提交拦截', () => {
  it('未登记时 upload 字段校验通过', async () => {
    const { wrapper, handle } = mountRenderer()
    const result = await handle.validate()
    expect(result.valid).toBe(true)
    expect(wrapper.emitted('uploading-change')).toBeUndefined()
  })

  it('登记进行中：validate 报 upload.inProgress，uploading-change 发 true', async () => {
    const { wrapper, handle, context } = mountRenderer()
    context.markUploadStatus('file', { uploading: 1, error: 0 })
    expect(wrapper.emitted('uploading-change')?.[0]?.[0]).toBe(true)
    expect(handle.isUploading()).toBe(true)
    const result = await handle.validate()
    expect(result.valid).toBe(false)
    expect(result.issues[0]).toMatchObject({ fieldId: 'file', code: 'upload.inProgress' })
  })

  it('登记失败：validate 报 upload.failed，uploading-change 发 false', async () => {
    const { wrapper, handle, context } = mountRenderer()
    context.markUploadStatus('file', { uploading: 1, error: 0 })
    context.markUploadStatus('file', { uploading: 0, error: 2 })
    const uploadingEvents = wrapper.emitted('uploading-change') ?? []
    expect(uploadingEvents[uploadingEvents.length - 1]?.[0]).toBe(false)
    expect(handle.isUploading()).toBe(false)
    const result = await handle.validate()
    expect(result.issues[0]).toMatchObject({ fieldId: 'file', code: 'upload.failed', message: '存在上传失败的文件，请重试或删除后再提交' })
  })

  it('登记归零后回到通过', async () => {
    const { handle, context } = mountRenderer()
    context.markUploadStatus('file', { uploading: 2, error: 1 })
    context.markUploadStatus('file', { uploading: 0, error: 0 })
    const result = await handle.validate()
    expect(result.valid).toBe(true)
  })

  it('进行中与失败互斥：优先报进行中', async () => {
    const { handle, context } = mountRenderer()
    context.markUploadStatus('file', { uploading: 1, error: 1 })
    const result = await handle.validate()
    expect(result.issues).toHaveLength(1)
    expect(result.issues[0]?.code).toBe('upload.inProgress')
  })
})

describe('联动运行时接线', () => {
  const reactiveNode = (id: string, extra: Record<string, unknown> = {}): FieldNode =>
    ({ kind: 'field', id, type: 'input', label: id, ...extra }) as FieldNode

  it('联动赋值经 setValue 写入 store，reason linkage，事件按字段发出', async () => {
    const wrapper = mount(Host, {
      props: {
        schema: schema([
          reactiveNode('a', { defaultValue: 'go' }),
          reactiveNode('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setValue', value: 'B2' }] }] }),
        ]),
        modelValue: {},
      },
    })
    await nextTick()
    expect(renderer!.handle.getValues()['b']).toBe('B2')
    const changes = wrapper.emitted('change') ?? []
    const linkage = changes.find((e) => (e[0] as { fieldId?: string }).fieldId === 'b')
    expect((linkage?.[0] as { reason?: string }).reason).toBe('linkage')
  })

  it('validate 过滤运行时隐藏字段的校验问题；值保留', async () => {
    const wrapper = mount(Host, {
      props: {
        schema: schema([
          reactiveNode('a', { defaultValue: 'hide' }),
          reactiveNode('b', { required: true, reactions: [{ watch: ['a'], when: { field: 'a', op: 'eq', value: 'hide' }, actions: [{ target: 'b', kind: 'setVisible', value: false }] }] }),
        ]),
        modelValue: { b: 'kept' },
      },
    })
    await nextTick()
    const result = await renderer!.handle.validate()
    expect(result.valid).toBe(true) // b 必填但被联动隐藏 → 跳过
    expect(renderer!.handle.getValues()['b']).toBe('kept') // 保留语义：隐藏不清值
    wrapper.setProps({ modelValue: { a: 'show', b: '' } }) // 受控 assign 覆盖 b 为空串 → 撤销显隐后必填生效
    await nextTick()
    const after = await renderer!.handle.validate()
    expect(after.valid).toBe(false) // 条件撤销 → 必填恢复生效（'' 为空值）
    expect(after.issues[0]).toMatchObject({ fieldId: 'b', code: 'rule.required' })
  })

  it('setValue(undefined) 删除键而非留 undefined', async () => {
    const wrapper = mount(Host, { props: { schema: schema([reactiveNode('a', { defaultValue: 'x' })]), modelValue: { a: 'y' } } })
    ctx!.setValue('a', undefined)
    await nextTick()
    expect(Object.keys(renderer!.handle.getValues())).not.toContain('a')
    void wrapper
  })
})
