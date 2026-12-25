import { describe, expect, it } from 'vitest'
import { defineComponent, h, inject } from 'vue'
import { mount } from '@vue/test-utils'
import type { FieldNode, FormSchema } from '@tim/form-builder-core'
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
