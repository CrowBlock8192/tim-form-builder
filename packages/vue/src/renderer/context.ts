import { computed, inject, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { NodeTypeViews } from '../adapters/types.js'
import type { DataSourceOption, FieldNode, FormServices, FormValues, MetaRegistry, ValidationIssue, ValueChangeReason } from '@tim-form/form-builder-core'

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
  /** 设计态画布标志：画布专用兜底仍以此为准（占位提示回落类型默认值等）；label 回落类型显示名已改为设计/生产一致（B10 修订），不受此标志控制。 */
  designing?: boolean
  /** 每字段的问题列表（来自最近一次校验；字段无问题时缺省）。 */
  issues: ComputedRef<Record<string, ValidationIssue[]>>
  /** 联动运行时：被 setVisible(false) 命中的字段集合（执行器维护，NodeView/validate 只读）。 */
  reactionHidden: Ref<Set<string>>
  /** 联动运行时：被 setDisabled(true) 命中的字段集合（视图只读，与 formDisabled / node.disabled 合并）。 */
  reactionDisabled: Ref<Set<string>>
  /** provider 源字段集中选项表（执行器维护；无执行器的上下文传空对象，useFieldOptions 自带回退）。 */
  fieldOptions: Record<string, FieldOptionsRuntime>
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
 * 联动执行器持有的字段选项运行时（`useReactions.fieldOptions` 的条目；按字段 id 索引）。
 * 选项视图只读消费；provider 调用、序号守卫与失效清理由执行器编排（Task 3 填充）。
 */
export interface FieldOptionsRuntime {
  /** 当前选项列表；加载中 / 失败保持上次成功结果或空数组。 */
  options: Ref<DataSourceOption[]>
  /** 是否有 provider 请求在飞。 */
  loading: Ref<boolean>
  /** 最近一次 provider 调用的错误文案（中文硬编码）；无错误为 `undefined`。 */
  error: Ref<string | undefined>
}

/**
 * 字段数据源解析：`static` 直接取选项；`provider` 读执行器的集中选项表
 * （联动 reload / 失效清理由执行器编排）；无执行器的上下文（设计器画布）回退一次性空 refs。
 */
export function useFieldOptions(node: FieldNode): FieldOptionsState {
  const ctx = useRendererContext()
  const source = node.source
  if (source?.kind === 'static') {
    return { options: ref(source.options ?? []), loading: ref(false) }
  }
  if (source?.kind === 'provider') {
    const entry = ctx.fieldOptions[node.id]
    if (entry) return { options: entry.options, loading: entry.loading }
  }
  return { options: ref<DataSourceOption[]>([]), loading: ref(false) }
}
