import { describe, expect, it } from 'vitest'
import { computed, defineComponent, h, provide, reactive, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { FieldNode, FormServices, UploadContext, UploadedFile, ValueChangeReason } from '@tim-form/form-builder-core'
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
  context: RendererContext
  services: FormServices
  calls: { file: File; ctx: UploadContext }[]
  setValueCalls: { id: string; value: unknown; reason?: ValueChangeReason }[]
  deferreds: Deferred[]
}

let harness: Harness | undefined

const Outer = defineComponent({
  props: { node: { type: Object, required: true }, initialValues: { type: Object, default: () => ({}) }, servicesExt: { type: Object, default: () => ({}) } },
  setup(props) {
    const calls: Harness['calls'] = []
    const setValueCalls: Harness['setValueCalls'] = []
    const deferreds: Harness['deferreds'] = []
    const values = reactive({ ...props.initialValues })
    const services: FormServices = {
      upload: (f, ctx) => {
        calls.push({ file: f, ctx })
        const d = deferred()
        deferreds.push(d)
        return d.p
      },
      ...props.servicesExt,
    }
    const context: RendererContext = {
      values,
      setValue: (id, value, reason) => { setValueCalls.push({ id, value, reason }) },
      disabled: computed(() => false),
      services,
      metas: {},
      views: {},
      issues: computed(() => ({})),
      reactionHidden: ref(new Set<string>()),
      reactionDisabled: ref(new Set<string>()),
      fieldOptions: {},
      uploadingFields: ref(new Set<string>()),
      failedFields: ref(new Set<string>()),
      markUploadStatus: () => {},
    }
    provide(rendererKey, context)
    harness = { tasks: undefined as never, context, services, calls, setValueCalls, deferreds }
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

const mountField = (n: FieldNode, initialValues: Record<string, unknown> = {}, servicesExt: FormServices = {}): Harness => {
  mount(Outer, { props: { node: n, initialValues, servicesExt } })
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

describe('重试与取消', () => {
  it('重试：reject 后重试再次调用服务，成功后值更新', async () => {
    const { tasks, calls, deferreds, setValueCalls } = mountField(node())
    tasks.addFiles([file('a', 10)])
    deferreds[0]?.reject(new Error('失败'))
    await flush()
    const item = tasks.items.value[0]!
    expect(item.status).toBe('error')
    tasks.retryItem(item)
    expect(calls).toHaveLength(2)
    deferreds[1]?.resolve({ name: 'a', url: 'https://x/a' })
    await flush()
    expect(item.status).toBe('done')
    expect(setValueCalls).toHaveLength(1)
    expect(setValueCalls[0]?.value).toEqual([{ name: 'a', url: 'https://x/a' }])
  })

  it('取消：条目移除、值不变；之后服务 resolve 也不写入', async () => {
    const { tasks, deferreds, setValueCalls } = mountField(node())
    tasks.addFiles([file('a', 10)])
    const item = tasks.items.value[0]!
    tasks.abortItem(item)
    expect(tasks.items.value).toHaveLength(0)
    expect(setValueCalls).toHaveLength(0)
    deferreds[0]?.resolve({ name: 'a', url: 'https://x/a' })
    await flush()
    expect(setValueCalls).toHaveLength(0)
  })
})

describe('删除流程', () => {
  const uploaded: UploadedFile = { name: 'a.png', url: 'https://x/a.png' }

  const mountDone = async (servicesExt: FormServices) => {
    const h = mountField(node(), {}, servicesExt)
    h.tasks.addFiles([file('a.png', 10)])
    h.deferreds[0]?.resolve(uploaded)
    await flush()
    expect(h.setValueCalls).toHaveLength(1)
    return h
  }

  it('删除成功：removeFile 通过后移除并同步值', async () => {
    const removes: unknown[] = []
    const { tasks, setValueCalls } = await mountDone({ removeFile: async (f) => { removes.push(f) } })
    const item = tasks.items.value[0]!
    await tasks.removeItem(item)
    expect(removes).toEqual([uploaded])
    expect(tasks.items.value).toHaveLength(0)
    expect(setValueCalls).toHaveLength(2)
    expect(setValueCalls[1]?.value).toEqual([])
    expect(setValueCalls[1]?.reason).toBe('upload')
  })

  it('删除失败：条目保留并标记，值不变', async () => {
    const { tasks, setValueCalls } = await mountDone({ removeFile: async () => { throw new Error('远端删除失败') } })
    const item = tasks.items.value[0]!
    await tasks.removeItem(item)
    expect(tasks.items.value).toHaveLength(1)
    expect(item.removeFailed).toBe(true)
    expect(item.error).toContain('删除失败')
    expect(setValueCalls).toHaveLength(1)
  })

  it('removeFile 缺省：直接移除并同步', async () => {
    const { tasks, setValueCalls } = await mountDone({})
    await tasks.removeItem(tasks.items.value[0]!)
    expect(tasks.items.value).toHaveLength(0)
    expect(setValueCalls).toHaveLength(2)
  })
})

describe('回显与外部值对齐', () => {
  it('legacy 值经 mapLegacyUploadValue 转换写回（reason init）', () => {
    const initial = [{ uid: 'u1', name: 'a.png', url: 'https://x/a.png' }]
    const { tasks, setValueCalls } = mountField(node(), { file: initial }, {
      mapLegacyUploadValue: () => [{ name: 'a.png', url: 'https://x/a.png' }],
    })
    expect(setValueCalls).toHaveLength(1)
    expect(setValueCalls[0]).toEqual({ id: 'file', value: [{ name: 'a.png', url: 'https://x/a.png' }], reason: 'init' })
    expect(tasks.items.value[0]).toMatchObject({ status: 'done', file: { name: 'a.png' } })
  })

  it('外部值对齐：值替换后 done 条目重建、in-flight 保留', async () => {
    const { tasks, context, deferreds, setValueCalls } = mountField(node())
    tasks.addFiles([file('a', 10)])
    deferreds[0]?.resolve({ name: 'a', url: 'https://x/a' })
    await flush()
    tasks.addFiles([file('b', 10)])
    ;(context.values as Record<string, unknown>).file = []
    await flush()
    expect(tasks.items.value).toHaveLength(1)
    expect(tasks.items.value[0]?.status).toBe('uploading')
    expect(tasks.items.value[0]?.raw?.name).toBe('b')
    expect(setValueCalls).toHaveLength(1)
  })

  it('卸载守卫：stopAll 后服务 resolve 不写入值', async () => {
    const { tasks, calls, deferreds, setValueCalls } = mountField(node())
    tasks.addFiles([file('a', 10)])
    tasks.stopAll()
    expect(calls[0]?.ctx.signal.aborted).toBe(true)
    deferreds[0]?.resolve({ name: 'a', url: 'https://x/a' })
    await flush()
    expect(setValueCalls).toHaveLength(0)
  })
})

describe('评审修复回归', () => {
  it('C2 卸载后：排队条目不得被启动', async () => {
    const { tasks, calls, deferreds } = mountField(node())
    tasks.addFiles([file('a', 10), file('b', 10), file('c', 10), file('d', 10), file('e', 10)])
    expect(calls).toHaveLength(3)
    tasks.stopAll()
    deferreds[0]?.resolve({ name: 'a', url: 'https://x/a' })
    deferreds[1]?.resolve({ name: 'b', url: 'https://x/b' })
    deferreds[2]?.resolve({ name: 'c', url: 'https://x/c' })
    await flush()
    expect(calls).toHaveLength(3)
  })

  it('I4 removeItem 对 uploading 条目先取消：迟到 resolve 不写值', async () => {
    const { tasks, deferreds, setValueCalls } = mountField(node())
    tasks.addFiles([file('a', 10)])
    const item = tasks.items.value[0]!
    await tasks.removeItem(item)
    expect(tasks.items.value).toHaveLength(0)
    // removeItem 自身的值同步（空列表）是契约行为；此后迟到结果不得再写
    expect(setValueCalls).toHaveLength(1)
    expect(setValueCalls[0]?.value).toEqual([])
    deferreds[0]?.resolve({ name: 'a', url: 'https://x/a' })
    await flush()
    expect(setValueCalls).toHaveLength(1)
  })

  it('I5 limit 数量上限：超出部分标 error 不入队', () => {
    const { tasks, calls } = mountField(node({ limit: 1 }))
    tasks.addFiles([file('a', 10), file('b', 10), file('c', 10)])
    const statuses = tasks.items.value.map((i) => i.status)
    expect(statuses).toEqual(['uploading', 'error', 'error'])
    expect(calls).toHaveLength(1)
  })
})

describe('C1 选择器累计列表去重', () => {
  it('同一 File 实例跨调用重复提交不重复入队（Arco 逐文件 emit change 场景）', () => {
    const { tasks } = mountField(node())
    const f = file('a', 10)
    const f2 = file('b', 10)
    tasks.addFiles([f])
    tasks.addFiles([f, f2])
    expect(tasks.items.value.map((i) => i.raw?.name)).toEqual(['a', 'b'])
  })
})
