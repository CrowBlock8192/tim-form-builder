import type { FormValues, JsonObject, JsonValue, UploadedFile } from './schema/types.js'

/** 值变更原因；`init` 仅用于挂载补默认值，每个字段最多一次。 */
export type ValueChangeReason = 'input' | 'linkage' | 'reset' | 'upload' | 'init'

export interface ValueChange {
  /** 变更后的完整值快照。 */
  values: FormValues
  /** 触发变更的字段；表单级变更（reset）可省略。 */
  fieldId?: string
  reason: ValueChangeReason
}

/** 上传运行时状态；`UploadItem[]` 只存在于渲染器内部，值中仅保留 `done` 文件。 */
export interface UploadItem {
  file: UploadedFile
  status: 'uploading' | 'done' | 'error'
  percent?: number
  error?: string
  retry(): void
  abort(): void
}

export interface UploadContext {
  fieldId: string
  signal: AbortSignal
  onProgress: (percent: number) => void
}

/**
 * 宿主注入的服务；包内不出现 axios、固定 URL 或凭证。
 * 契约：docs/dev/reference/form-builder-api-contract.md §3。
 */
export interface FormServices {
  upload?: (file: File, ctx: UploadContext) => Promise<UploadedFile>
  removeFile?: (file: UploadedFile, ctx: { fieldId: string; signal: AbortSignal }) => Promise<void>
  providers?: Record<string, (params: JsonObject, values: FormValues, signal: AbortSignal) => Promise<JsonValue>>
  validators?: Record<string, (value: JsonValue | undefined, values: FormValues) => Promise<string | undefined> | string | undefined>
  t?: (key: string, params?: Record<string, unknown>) => string
  /** 旧 `UploadFileItem[]` → `UploadedFile[]`，由宿主按自己的上传实现提供。 */
  mapLegacyUploadValue?: (raw: unknown) => UploadedFile[]
}
