import { describe, expect, it } from 'vitest'
import { computed, defineComponent, h, provide, reactive, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { FieldNode, UploadContext, UploadedFile, ValueChangeReason } from '@tim/form-builder-core'
import { rendererKey, type RendererContext } from './context.js'
import { useUploadField, type UploadTaskItem } from './useUploadField.js'

const file = (name: string, bytes: number): File => new File([new ArrayBuffer(bytes)], name)
const node = (props: Record<string, unknown> = {}): FieldNode =>
  ({ kind: 'field', id: 'file', type: 'upload', props }) as FieldNode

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

interface Harness {
  tasks: ReturnType<typeof useUploadField>
  calls: { file: File; ctx: UploadContext }[]
  setValueCalls: { id: string; value: unknown; reason?: ValueChangeReason }[]
  deferreds: Deferred[]
}

let harness: Harness | undefined

const Outer = defineComponent({
  props: { node: { type: Object, required: true }, initialValues: { type: Object, default: () => ({}) } },
  setup(props) {
    const calls: Harness['calls'] = []
    const setValueCalls: Harness['setValueCalls'] = []
    const deferreds: Harness['deferreds'] = []
    const values = reactive({ ...props.initialValues })
    const context: RendererContext = {
      values,
      setValue: (id, value, reason) => { setValueCalls.push({ id, value, reason }) },
      disabled: computed(() => false),
      services: {
        upload: (f, ctx) => {
          calls.push({ file: f, ctx })
          const d = deferred()
          deferreds.push(d)
          return d.p
        },
      },
      metas: {},
      views: {},
      issues: computed(() => ({})),
      uploadingFields: ref(new Set<string>()),
      failedFields: ref(new Set<string>()),
      markUploadStatus: () => {},
    }
    provide(rendererKey, context)
    harness = { tasks: undefined as never, calls, setValueCalls, deferreds }
    return () => h(Inner, { node: props.node })
  },
})

const Inner = defineComponent({
  props: { node: { type: Object, required: true } },
  setup(innerProps) {
    harness!.tasks = useUploadField(innerProps.node as FieldNode)
    return () => null
  },
})

const mountField = (n: FieldNode, initialValues: Record<string, unknown> = {}): Harness => {
  mount(Outer, { props: { node: n, initialValues } })
  return harness!
}

/** deferred 的 then/finally 为微任务；用宏任务清空全部待决回调后再断言。 */
const flush = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0) })

describe('并发队列', () => {
  it('默认并发 3：5 个文件先飞 3，完成一个补一个', async () => {
    const { tasks, calls, deferreds } = mountField(node())
    tasks.addFiles([file('a', 10), file('b', 10), file('c', 10), file('d', 10), file('e', 10)])
    expect(calls).toHaveLength(3)
    deferreds[0]?.resolve({ name: 'a', url: 'https://x/a' })
    await flush()
    expect(calls).toHaveLength(4)
    deferreds[1]?.resolve({ name: 'b', url: 'https://x/b' })
    deferreds[2]?.resolve({ name: 'c', url: 'https://x/c' })
    await flush()
    expect(calls).toHaveLength(5)
  })

  it('maxConcurrent: 1 时任一时刻在飞不超过 1', async () => {
    const { tasks, calls, deferreds } = mountField(node({ maxConcurrent: 1 }))
    tasks.addFiles([file('a', 10), file('b', 10), file('c', 10)])
    expect(calls).toHaveLength(1)
    deferreds[0]?.resolve({ name: 'a', url: 'https://x/a' })
    await flush()
    expect(calls).toHaveLength(2)
  })
})

describe('大小与条目约束', () => {
  it('maxSizeMb 超限立即标 error：不调服务、不写值', () => {
    const { tasks, calls, setValueCalls } = mountField(node({ maxSizeMb: 1 }))
    tasks.addFiles([file('big.bin', 2 * 1024 * 1024)])
    const item = tasks.items.value[0]
    expect(item?.status).toBe('error')
    expect(item?.error).toContain('超过')
    expect(calls).toHaveLength(0)
    expect(setValueCalls).toHaveLength(0)
  })

  it('maxSizeMb 非正视为不限制', () => {
    const { tasks, calls } = mountField(node({ maxSizeMb: 0 }))
    tasks.addFiles([file('big.bin', 2 * 1024 * 1024)])
    expect(calls).toHaveLength(1)
  })

  it('非法条目过滤：只收 File', () => {
    const { tasks } = mountField(node())
    tasks.addFiles([null, 'x', file('a', 10)])
    expect(tasks.items.value).toHaveLength(1)
    expect(tasks.items.value[0]?.raw?.name).toBe('a')
  })
})

describe('任务生命周期', () => {
  it('进度写入条目 percent', () => {
    const { tasks, calls, deferreds } = mountField(node())
    tasks.addFiles([file('a', 10)])
    calls[0]?.ctx.onProgress(40)
    expect(tasks.items.value[0]?.percent).toBe(40)
    deferreds[0]?.resolve({ name: 'a', url: 'https://x/a' })
  })

  it('完成同步：setValue 写 UploadedFile[]（reason upload）', async () => {
    const { tasks, deferreds, setValueCalls } = mountField(node())
    tasks.addFiles([file('a.png', 10)])
    deferreds[0]?.resolve({ name: 'a.png', url: 'https://x/a.png' })
    await flush()
    expect(tasks.items.value[0]?.status).toBe('done')
    expect(setValueCalls).toHaveLength(1)
    expect(setValueCalls[0]).toEqual({ id: 'file', value: [{ name: 'a.png', url: 'https://x/a.png' }], reason: 'upload' })
  })

  it('服务 reject：条目 error 带消息，值不含该文件', async () => {
    const { tasks, deferreds, setValueCalls } = mountField(node())
    tasks.addFiles([file('a', 10)])
    deferreds[0]?.reject(new Error('服务不可用'))
    await flush()
    const item = tasks.items.value[0]
    expect(item?.status).toBe('error')
    expect(item?.error).toBe('服务不可用')
    expect(setValueCalls).toHaveLength(0)
  })

  it('已有值回显：初值 UploadedFile[] 变为 done 条目', () => {
    const initial: UploadedFile = { name: 'kept.png', url: 'https://x/kept.png' }
    const { tasks } = mountField(node(), { file: [initial] })
    expect(tasks.items.value[0]).toMatchObject({ status: 'done', file: initial })
  })
})
