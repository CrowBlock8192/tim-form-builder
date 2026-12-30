import { computed, provide, reactive, ref, watch } from 'vue'
import type { AdapterDefinition, NodeTypeViews } from '../adapters/types.js'
import {
  ValidationCode,
  builtinTypes,
  collectFields,
  validateFieldValue,
  validateValues,
  type FormNode,
  type FormValues,
  type ValidationIssue,
  type ValidationResult,
  type ValidationTrigger,
  type ValueChangeReason,
} from '@tim-form/form-builder-core'
import type { FormRendererEmits, FormRendererHandle, FormRendererProps } from './types.js'
import { rendererKey, type RendererContext } from './context.js'
import { useReactions } from './useReactions.js'

/**
 * 渲染器运行时：值存储（受控/非受控）、默认值初始化、校验编排与上下文注入。
 * 契约：docs/dev/reference/form-builder-api-contract.md §2。
 */
export function useFormRenderer(
  props: FormRendererProps,
  emit: FormRendererEmits,
  adapter?: AdapterDefinition,
): { handle: FormRendererHandle; values: FormValues } {
  const metas = { ...builtinTypes, ...adapter?.metas }
  const views: Record<string, NodeTypeViews> = { ...(adapter?.views ?? {}) }

  // 受控/非受控在挂载时确定
  let controlled = props.modelValue !== undefined
  const store = reactive<FormValues>({})
  const uploadingFields = ref(new Set<string>())
  const failedFields = ref(new Set<string>())
  const issuesMap = ref<Record<string, ValidationIssue[]>>({})
  const issues = computed(() => issuesMap.value)

  const snapshot = (): FormValues => JSON.parse(JSON.stringify(store)) as FormValues
  const emitUpdate = () => emit('update:modelValue', snapshot())

  /** 把缺失（`undefined`）字段的默认值写入存储；`null`/`''`/`false`/`0`/`[]` 视为已有值。 */
  const fillDefaults = (): string[] => {
    const touched: string[] = []
    for (const field of collectFields(props.schema.nodes)) {
      if (store[field.id] === undefined && field.defaultValue !== undefined) {
        store[field.id] = field.defaultValue
        touched.push(field.id)
      }
    }
    return touched
  }

  const seed = (values: FormValues | undefined) => {
    if (values) Object.assign(store, values)
  }

  seed(controlled ? props.modelValue : props.defaultValues)
  const initTouched = fillDefaults()
  if (initTouched.length > 0) {
    emitUpdate()
    for (const fieldId of initTouched) emit('change', { values: snapshot(), fieldId, reason: 'init' })
  }

  // 受控模式跟随外部值；提供状态变化按契约警告并重新初始化
  watch(
    () => props.modelValue,
    (value, prev) => {
      const provided = value !== undefined
      if (provided) {
        if (!controlled) {
          console.warn('[form-builder] modelValue 由无到有：受控/非受控模式在挂载时确定，本次忽略')
          return
        }
        Object.assign(store, value)
        return
      }
      if (controlled && prev !== undefined) {
        console.warn('[form-builder] modelValue 由有到无：重新以非受控模式初始化')
        controlled = false
        for (const key of Object.keys(store)) delete store[key]
        seed(props.defaultValues)
        const touched = fillDefaults()
        if (touched.length > 0) emitUpdate()
      }
    },
    { deep: true },
  )

  const findField = (id: string): FormNode | undefined => {
    let found: FormNode | undefined
    const walk = (nodes: FormNode[]): void => {
      for (const node of nodes) {
        if (node.id === id) found = node
        if (node.kind === 'layout') node.regions.forEach((r) => walk(r.nodes))
      }
    }
    walk(props.schema.nodes)
    return found
  }

  const revalidateField = async (id: string, trigger?: ValidationTrigger): Promise<void> => {
    const node = findField(id)
    if (!node || node.kind !== 'field') return
    const list = await validateFieldValue(node, snapshot(), { validators: props.services?.validators, trigger })
    const next = { ...issuesMap.value }
    if (list.length > 0) next[id] = list
    else delete next[id]
    issuesMap.value = next
    emit('issues-change', Object.values(next).flat())
  }

  const setValue = (id: string, value: unknown, reason: ValueChangeReason = 'input'): void => {
    // 视图传入的是各 UI 库的受控值，协议形态为 JsonValue；非法值由字段视图自行约束
    // undefined 按删除处理（联动失效清理删键；视图清空同步受益）
    if (value === undefined) delete store[id]
    else store[id] = value as FormValues[string]
    emitUpdate()
    emit('change', { values: snapshot(), fieldId: id, reason })
    // 现场消除/刷新已有问题的字段，避免“改对了错误还在”
    if (issuesMap.value[id]?.length) void revalidateField(id)
  }

  // 联动执行器：值与 Schema 的联动运行时（初始化轮在 fillDefaults 之后，条件可见默认值）
  const reactions = useReactions({ schema: () => props.schema, values: store, setValue, services: props.services ?? {} })
  // Schema 替换（引用比较即可，设计器替换整对象）：abort 在飞请求并重跑一轮
  watch(() => props.schema, () => reactions.reset())

  /** 失焦校验：仅执行命中 blur 时机的规则（缺省时机规则一并命中），错误就地展示。 */
  const validateOnBlur = (id: string): void => {
    void revalidateField(id, 'blur')
  }

  const validate = async (fieldIds?: string[]): Promise<ValidationResult> => {
    const values = snapshot()
    let list = await validateValues(props.schema.nodes, values, { validators: props.services?.validators })
    // 上传字段：服务未注入 → 配置错误（不发起任何请求）；进行中/失败由上传任务登记补充
    for (const field of collectFields(props.schema.nodes)) {
      if (metas[field.type]?.valueType !== 'file') continue
      if (typeof props.services?.upload !== 'function') {
        list.push({ fieldId: field.id, code: ValidationCode.UploadServiceMissing, message: '未注入上传服务（services.upload）' })
      } else if (uploadingFields.value.has(field.id)) {
        list.push({ fieldId: field.id, code: ValidationCode.UploadInProgress, message: '文件上传中，请稍后再提交' })
      } else if (failedFields.value.has(field.id)) {
        list.push({ fieldId: field.id, code: ValidationCode.UploadFailed, message: '存在上传失败的文件，请重试或删除后再提交' })
      }
    }
    // 运行时隐藏字段跳过校验（值保留语义）；静态隐藏已由 validateValues 过滤
    list = list.filter((issue) => !reactions.reactionHidden.value.has(issue.fieldId))
    if (fieldIds?.length) {
      const only = new Set(fieldIds)
      list = list.filter((issue) => only.has(issue.fieldId))
    }
    const map: Record<string, ValidationIssue[]> = {}
    for (const issue of list) (map[issue.fieldId] ??= []).push(issue)
    issuesMap.value = map
    const flat = Object.values(map).flat()
    emit('issues-change', flat)
    return { valid: flat.length === 0, issues: flat }
  }

  const reset = (): void => {
    for (const key of Object.keys(store)) delete store[key]
    seed(controlled ? props.modelValue : props.defaultValues)
    const touched = fillDefaults()
    issuesMap.value = {}
    emitUpdate()
    emit('change', { values: snapshot(), reason: 'reset' })
    for (const fieldId of touched) emit('change', { values: snapshot(), fieldId, reason: 'init' })
  }

  const context: RendererContext = {
    values: store,
    setValue,
    disabled: computed(() => props.disabled ?? false),
    services: props.services ?? {},
    metas,
    views,
    issues,
    validateOnBlur,
    reactionHidden: reactions.reactionHidden,
    reactionDisabled: reactions.reactionDisabled,
    fieldOptions: reactions.fieldOptions,
    uploadingFields,
    failedFields,
    markUploadStatus: (fieldId, counts) => {
      const nextUploading = new Set(uploadingFields.value)
      const nextFailed = new Set(failedFields.value)
      if (counts.uploading > 0) nextUploading.add(fieldId)
      else nextUploading.delete(fieldId)
      if (counts.error > 0) nextFailed.add(fieldId)
      else nextFailed.delete(fieldId)
      const transitioned = nextUploading.size !== uploadingFields.value.size
      uploadingFields.value = nextUploading
      failedFields.value = nextFailed
      if (transitioned) emit('uploading-change', nextUploading.size > 0)
    },
  }
  provide(rendererKey, context)

  const handle: FormRendererHandle = {
    getSchema: () => props.schema,
    getValues: snapshot,
    setFieldValues: (patch, reason = 'input') => {
      Object.assign(store, patch)
      emitUpdate()
      emit('change', { values: snapshot(), reason })
    },
    validate,
    reset,
    isUploading: () => uploadingFields.value.size > 0,
    scrollToIssue: (issue) => {
      if (typeof document === 'undefined') return
      document.querySelector(`[data-fb-field="${CSS.escape(issue.fieldId)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    },
  }

  return { handle, values: store }
}
