import { describe, expect, it } from 'vitest'
import { computed, defineComponent, h, provide, reactive, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { rendererKey, useFormRenderer, type FieldNode, type FormRendererEmits, type FormRendererProps, type FormSchema, type RendererContext, type UploadedFile } from '@tim-form/form-builder-vue'
import { arcoAdapter } from '../../adapter.js'
import UploadView from './upload-view.vue'

const uploadNode: FieldNode = { kind: 'field', id: 'file', type: 'upload', label: '附件' } as FieldNode
const schemaOf = (node: FieldNode): FormSchema =>
  ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes: [node] }) as unknown as FormSchema

const file = (name: string, bytes = 10): File => new File([new ArrayBuffer(bytes)], name)

interface Deferred {
  p: Promise<UploadedFile>
  resolve: (f: UploadedFile) => void
  reject: (e: Error) => void
}
const deferred = (): Deferred => {
  let resolve!: (f: UploadedFile) => void
  let reject!: (e: Error) => void
  const p = new Promise<UploadedFile>((res, rej) => { resolve = res; reject = rej })
  return { p, resolve, reject }
}

let handle: import('@tim-form/form-builder-vue').FormRendererHandle | undefined
const Host = defineComponent({
  props: { node: { type: Object, required: true }, services: { type: Object, default: () => ({}) } },
  emits: ['update:modelValue', 'change', 'uploading-change', 'issues-change'],
  setup(props, { emit }) {
    const rendererProps = { schema: schemaOf(props.node as FieldNode), modelValue: {}, services: props.services } as unknown as FormRendererProps
    const { handle: rendererHandle } = useFormRenderer(rendererProps, emit as FormRendererEmits, arcoAdapter)
    handle = rendererHandle
    return () => h(UploadView, { node: props.node as FieldNode })
  },
})

const mountView = (services: Record<string, unknown> = {}) => {
  const deferreds: Deferred[] = []
  const full = {
    upload: (f: File, ctx: import('@tim-form/form-builder-vue').UploadContext): Promise<UploadedFile> => {
      const d = deferred()
      deferreds.push(d)
      return d.p
    },
    ...services,
  }
  const wrapper = mount(Host, { props: { node: uploadNode, services: full } })
  const view = wrapper.findComponent(UploadView)
  return { wrapper, view, deferreds }
}
const viewApi = (view: ReturnType<typeof mountView>['view']) =>
  view.vm as unknown as { items: { status: string; file: { name: string } }[]; addFiles(files: File[]): void }
const flush = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0) })

describe('上传视图集成', () => {
  it('成功链：完成条目渲染文件名并发出值更新', async () => {
    const { wrapper, view, deferreds } = mountView()
    viewApi(view).addFiles([file('a.png')])
    deferreds[0]?.resolve({ name: 'a.png', url: 'https://x/a.png' })
    await flush()
    const item = wrapper.find('.fb-upload-item')
    expect(item.classes()).toContain('is-done')
    expect(item.text()).toContain('a.png')
    const values = wrapper.emitted('update:modelValue') ?? []
    expect(values[values.length - 1]?.[0]).toEqual({ file: [{ name: 'a.png', url: 'https://x/a.png' }] })
  })

  it('失败链：错误文案渲染，validate 报 upload.failed', async () => {
    const { view, deferreds } = mountView()
    viewApi(view).addFiles([file('a.png')])
    deferreds[0]?.reject(new Error('服务不可用'))
    await flush()
    const item = view.find('.fb-upload-item')
    expect(item.classes()).toContain('is-error')
    expect(item.text()).toContain('服务不可用')
    const result = await handle!.validate()
    expect(result.valid).toBe(false)
    expect(result.issues[0]).toMatchObject({ fieldId: 'file', code: 'upload.failed' })
  })

  it('取消：uploading 条目点移除按钮后消失', async () => {
    const { view } = mountView()
    viewApi(view).addFiles([file('a.png')])
    await flush()
    expect(view.findAll('.fb-upload-item')).toHaveLength(1)
    await view.find('.fb-upload-item__remove').trigger('click')
    await flush()
    expect(view.findAll('.fb-upload-item')).toHaveLength(0)
  })

  it('多文件并发：6 个文件在飞不超过 3', () => {
    const { view, deferreds } = mountView()
    viewApi(view).addFiles([file('a'), file('b'), file('c'), file('d'), file('e'), file('f')])
    expect(deferreds).toHaveLength(3)
    expect(viewApi(view).items.filter((i) => i.status === 'uploading')).toHaveLength(6)
  })

  it('删除失败：条目保留并显示提示', async () => {
    const { wrapper, view, deferreds } = mountView({ removeFile: async () => { throw new Error('远端删除失败') } })
    const api = viewApi(view)
    api.addFiles([file('a.png')])
    deferreds[0]?.resolve({ name: 'a.png', url: 'https://x/a.png' })
    await flush()
    await view.find('.fb-upload-item__remove').trigger('click')
    await flush()
    expect(view.findAll('.fb-upload-item')).toHaveLength(1)
    expect(view.find('.fb-upload-item').text()).toContain('删除失败')
    expect(wrapper.emitted('update:modelValue')?.length).toBe(1)
  })

  it('提交拦截：进行中 validate 报 upload.inProgress', async () => {
    const { view } = mountView()
    viewApi(view).addFiles([file('a'), file('b')])
    const result = await handle!.validate()
    expect(result.valid).toBe(false)
    expect(result.issues[0]).toMatchObject({ fieldId: 'file', code: 'upload.inProgress', message: '文件上传中，请稍后再提交' })
    void view
  })

  it('生产态无服务：显示配置错误告警', () => {
    const wrapper = mount(Host, { props: { node: uploadNode, services: {} } })
    expect(wrapper.find('.arco-alert').text()).toContain('上传服务未注入')
  })
})

describe('设计态', () => {
  it('选择器禁用且无配置错误告警', () => {
    const DesignHost = defineComponent({
      setup() {
        const context = {
          values: reactive({}),
          setValue: () => {},
          disabled: computed(() => false),
          services: {},
          metas: {},
          views: {},
          designing: true,
          issues: computed(() => ({})),
          reactionHidden: ref(new Set<string>()),
          reactionDisabled: ref(new Set<string>()),
          fieldOptions: {},
          uploadingFields: ref(new Set<string>()),
          failedFields: ref(new Set<string>()),
          markUploadStatus: () => {},
        } as RendererContext
        provide(rendererKey, context)
        return () => h(UploadView, { node: uploadNode })
      },
    })
    const wrapper = mount(DesignHost)
    expect(wrapper.find('.arco-alert').exists()).toBe(false)
    expect(wrapper.find('.arco-upload').classes()).toContain('arco-upload-disabled')
  })
})
