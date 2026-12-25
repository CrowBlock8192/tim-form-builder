import { ref, watch, type Ref } from 'vue'
import type { FieldNode, UploadedFile, UploadItem } from '@tim/form-builder-core'
import { useFieldValue } from './context.js'

/** 内部条目：契约 UploadItem + 任务载体；不出渲染器包。`raw` 仅有任务条目携带（回显条目为既有值）。 */
export interface UploadTaskItem extends UploadItem {
  raw?: File
  uploaded?: UploadedFile
  removeFailed?: boolean
}

interface TaskState {
  controller: AbortController
  aborted: boolean
}

/**
 * 上传字段状态机（框架无关）：`UploadTaskItem[]` 只存在本组合式函数内部，
 * `FormValues[id]` 始终为 done 的 `UploadedFile[]`。契约：docs/analyze/form-builder-api-contract.md §5。
 */
export function useUploadField(node: FieldNode): {
  items: Ref<UploadTaskItem[]>
  addFiles(files: unknown[]): void
  removeItem(item: UploadTaskItem): Promise<void>
  abortItem(item: UploadTaskItem): void
  retryItem(item: UploadTaskItem): void
  stopAll(): void
} {
  const { values, setValue, services, markUploadStatus } = useFieldValue(node.id)
  const items = ref<UploadTaskItem[]>([])
  const started = new WeakSet<UploadTaskItem>()
  const tasks = new WeakMap<UploadTaskItem, TaskState>()
  const lastSynced = ref('')

  const prop = (key: string): unknown => (node.props as Record<string, unknown> | undefined)?.[key]
  const concurrent = (): number => {
    const n = prop('maxConcurrent')
    return typeof n === 'number' && n > 0 ? n : 3
  }
  const counts = () => ({
    uploading: items.value.filter((i) => i.status === 'uploading' && started.has(i)).length,
    error: items.value.filter((i) => i.status === 'error').length,
  })
  const doneList = (): UploadedFile[] => items.value.filter((i) => i.status === 'done').map((i) => i.uploaded ?? i.file)

  const syncValue = (): void => {
    const list = doneList()
    setValue(node.id, list, 'upload')
    lastSynced.value = JSON.stringify(list)
    markUploadStatus(node.id, counts())
  }

  const startTask = (item: UploadTaskItem): void => {
    const upload = services.upload
    if (item.raw === undefined || typeof upload !== 'function') return
    const controller = new AbortController()
    const state: TaskState = { controller, aborted: false }
    tasks.set(item, state)
    void upload(item.raw, { fieldId: node.id, signal: controller.signal, onProgress: (percent) => { item.percent = percent } })
      .then((uploaded) => {
        if (state.aborted) return
        item.uploaded = uploaded
        item.status = 'done'
        syncValue()
      })
      .catch((err: unknown) => {
        if (state.aborted) return
        item.status = 'error'
        item.error = err instanceof Error ? err.message : String(err)
      })
      .finally(() => {
        pump()
        markUploadStatus(node.id, counts())
      })
  }

  const pump = (): void => {
    let active = items.value.filter((i) => i.status === 'uploading' && started.has(i)).length
    for (const item of items.value) {
      if (active >= concurrent()) return
      if (item.status !== 'uploading' || started.has(item)) continue
      started.add(item)
      active++
      startTask(item)
    }
  }

  const addFiles = (files: unknown[]): void => {
    for (const f of files) {
      if (!(f instanceof File)) continue
      const maxSizeMb = prop('maxSizeMb')
      const item: UploadTaskItem = {
        file: { name: f.name, url: '' },
        raw: f,
        status: 'uploading',
        percent: 0,
        retry: () => retryItem(item),
        abort: () => abortItem(item),
      }
      if (typeof maxSizeMb === 'number' && maxSizeMb > 0 && f.size > maxSizeMb * 1024 * 1024) {
        item.status = 'error'
        item.error = `文件大小超过 ${maxSizeMb} MB 限制`
      }
      items.value.push(item)
    }
    pump()
    markUploadStatus(node.id, counts())
  }

  // 回显：UploadedFile[] 直读为 done 条目；legacy 形状经 mapLegacyUploadValue 转换写回（reason init，仅挂载一次）。
  const isUploadedFile = (v: unknown): v is UploadedFile =>
    typeof v === 'object' && v !== null && !Array.isArray(v) && typeof (v as UploadedFile).name === 'string' && typeof (v as UploadedFile).url === 'string' && !('uid' in v)
  const isUploadedFileList = (v: unknown): v is UploadedFile[] => Array.isArray(v) && v.every(isUploadedFile)
  const noop = (): void => {}
  const doneItem = (file: UploadedFile): UploadTaskItem => ({ file, status: 'done', retry: noop, abort: noop })

  const initial = values[node.id]
  if (Array.isArray(initial) && !isUploadedFileList(initial) && typeof services.mapLegacyUploadValue === 'function') {
    const converted = services.mapLegacyUploadValue(initial)
    setValue(node.id, converted, 'init')
    lastSynced.value = JSON.stringify(converted)
    items.value.push(...converted.map(doneItem))
  } else if (Array.isArray(initial)) {
    for (const v of initial) {
      if (isUploadedFile(v)) items.value.push(doneItem(v))
    }
    lastSynced.value = JSON.stringify(doneList())
  }

  // 重试：error 条目重新入队（契约条目级 retry() 的实现体）。
  const retryItem = (item: UploadTaskItem): void => {
    if (item.status !== 'error') return
    item.status = 'uploading'
    item.error = undefined
    item.removeFailed = undefined
    started.delete(item)
    pump()
    markUploadStatus(node.id, counts())
  }

  // 用户取消：条目移除；aborted 守卫确保迟到的 resolve 不写入值。
  const abortItem = (item: UploadTaskItem): void => {
    const state = tasks.get(item)
    if (state) {
      state.aborted = true
      state.controller.abort()
    }
    const idx = items.value.indexOf(item)
    if (idx >= 0) items.value.splice(idx, 1)
    markUploadStatus(node.id, counts())
  }

  // 删除：先调 removeFile 成功才移除；失败保留并条目级提示（不阻塞提交）。
  const removeItem = async (item: UploadTaskItem): Promise<void> => {
    const remove = services.removeFile
    if (typeof remove === 'function' && item.status === 'done') {
      const controller = new AbortController()
      try {
        await remove(item.uploaded ?? item.file, { fieldId: node.id, signal: controller.signal })
      } catch {
        item.removeFailed = true
        item.error = '删除失败，文件已保留'
        return
      }
    }
    const idx = items.value.indexOf(item)
    if (idx >= 0) items.value.splice(idx, 1)
    syncValue()
  }

  // 卸载：abort 全部进行中请求；aborted 守卫阻止迟到的服务结果写入值。
  const stopAll = (): void => {
    for (const item of items.value) {
      if (item.status !== 'uploading') continue
      const state = tasks.get(item)
      if (state && !state.aborted) {
        state.aborted = true
        state.controller.abort()
      }
    }
  }

  // 外部值对齐（受控 reset 等）：值与最后写入不一致时重建 done 条目，进行中/失败条目保留。
  watch(
    () => values[node.id],
    (v) => {
      if (JSON.stringify(v ?? []) === lastSynced.value) return
      const next = Array.isArray(v) ? (v as unknown[]).filter(isUploadedFile) : []
      items.value = [...items.value.filter((i) => i.status !== 'done'), ...next.map(doneItem)]
      lastSynced.value = JSON.stringify(doneList())
    },
  )

  return { items, addFiles, removeItem, abortItem, retryItem, stopAll }
}
