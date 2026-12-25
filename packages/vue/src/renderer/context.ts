import { computed, inject, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { NodeTypeViews } from '../adapters/types.js'
import type { DataSourceOption, DataSourceSpec, FormServices, FormValues, MetaRegistry, ValidationIssue, ValueChangeReason } from '@tim/form-builder-core'

/**
 * 渲染器运行时上下文：由 `useFormRenderer` 提供给各节点视图。
 * 视图只通过本上下文与渲染器交互，不直接操作 Schema 或组件 props 以外的状态。
 */
export interface RendererContext {
  /** 值存储（响应式）；key 为节点 id。视图视为只读，写入一律走 `setValue`。 */
  values: FormValues
  /** 写入字段值并发出 `update:modelValue` / `change`。 */
  setValue(id: string, value: unknown, reason?: ValueChangeReason): void
  /** 表单级禁用（响应式）。 */
  disabled: ComputedRef<boolean>
  services: FormServices
  /** 类型元数据（内置 + 适配器追加）。 */
  metas: MetaRegistry
  /** 适配器视图表：type → 视图。 */
  views: Record<string, NodeTypeViews>
  /** 设计器画布复用字段视图时置 true：隐藏节点仍渲染（否则无法取消隐藏）。 */
  showHidden?: boolean
  /** 设计态画布标志：视图可做展示兜底（label 缺省回落类型显示名、占位提示回落类型默认值），生产渲染不受影响。 */
  designing?: boolean
  /** 每字段的问题列表（来自最近一次校验；字段无问题时缺省）。 */
  issues: ComputedRef<Record<string, ValidationIssue[]>>
  /** 失焦校验：字段视图在焦点离开时调用，渲染器仅执行命中 blur 时机的规则。设计态画布不提供。 */
  validateOnBlur?(id: string): void
  /** 上传运行时挂钩：进行中/有失败条目的字段集合（上传任务实现，渲染器只读）。 */
  uploadingFields: Ref<Set<string>>
  failedFields: Ref<Set<string>>
  /** 上传任务登记：以该字段当前的进行中/失败条目数为准（绝对值，避免增删漂移）。 */
  markUploadStatus(fieldId: string, counts: { uploading: number; error: number }): void
}

export const rendererKey: InjectionKey<RendererContext> = Symbol('form-builder-renderer')

export function useRendererContext(): RendererContext {
  const ctx = inject(rendererKey)
  if (!ctx) throw new Error('[form-builder] 节点视图必须在 FormRenderer 内使用')
  return ctx
}

/** 字段视图的值绑定：`v-model` 直连渲染器值存储，附带本字段的问题列表。 */
export function useFieldValue(id: string) {
  const ctx = useRendererContext()
  const modelValue = computed<unknown>({
    get: () => ctx.values[id],
    set: (value) => ctx.setValue(id, value),
  })
  const issues = computed<ValidationIssue[]>(() => ctx.issues.value[id] ?? [])
  return { ...ctx, modelValue, issues }
}

export interface FieldOptionsState {
  options: Ref<DataSourceOption[]>
  loading: Ref<boolean>
}

/**
 * 字段数据源解析：`static` 直接取选项；`provider` 经 `services.providers` 异步加载。
 * provider 重新加载由联动任务接入，首发仅在挂载时加载一次。
 */
export function useFieldOptions(source: DataSourceSpec | undefined): FieldOptionsState {
  const ctx = useRendererContext()
  const options = ref<DataSourceOption[]>([])
  const loading = ref(false)
  if (source?.kind === 'static') {
    options.value = source.options ?? []
  } else if (source?.kind === 'provider') {
    onMountedLoad(source, ctx, options, loading)
  }
  return { options, loading }
}

function onMountedLoad(
  source: DataSourceSpec,
  ctx: RendererContext,
  options: Ref<DataSourceOption[]>,
  loading: Ref<boolean>,
): void {
  if (source.kind !== 'provider') return
  const providerId = source.providerId
  if (typeof providerId !== 'string') return
  void Promise.resolve().then(async () => {
    const provider = ctx.services.providers?.[providerId]
    if (!provider) {
      // providerId 未声明属于 Schema 校验问题；运行时静默保持空选项
      return
    }
    loading.value = true
    const controller = new AbortController()
    try {
      const res = await provider(source.params ?? {}, JSON.parse(JSON.stringify(ctx.values)) as FormValues, controller.signal)
      options.value = Array.isArray(res) ? (res as unknown as DataSourceOption[]) : []
    } catch {
      // 网络失败保持空选项；重试策略随联动任务定义
    } finally {
      loading.value = false
    }
  })
}
