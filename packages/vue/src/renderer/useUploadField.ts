import { ref, type Ref } from 'vue'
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

  // 回显：值中的既有 UploadedFile[] 直接变为 done 条目（无任务载体）。
  // 旧版非 UploadedFile 形状（含任务字段/缺 url 字符串）不在此处理——随 removeFile/legacy 转换任务落地。
  const initial = values[node.id]
  if (Array.isArray(initial)) {
    for (const v of initial) {
      const uploaded = v as unknown as UploadedFile
      if (uploaded && typeof uploaded === 'object' && typeof uploaded.name === 'string' && typeof uploaded.url === 'string') {
        items.value.push({ file: uploaded, status: 'done', retry: () => {}, abort: () => {} })
      }
    }
  }
  lastSynced.value = JSON.stringify(doneList())

  // removeItem / abortItem / retryItem / stopAll：随任务完整链落地（T4）。
  const removeItem = async (_item: UploadTaskItem): Promise<void> => {}
  const abortItem = (_item: UploadTaskItem): void => {}
  const retryItem = (_item: UploadTaskItem): void => {}
  const stopAll = (): void => {}

  return { items, addFiles, removeItem, abortItem, retryItem, stopAll }
}
