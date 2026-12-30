import { computed, provide, reactive, ref, shallowRef, toRaw, watch } from 'vue'
import {
  builtinTypes,
  cloneNodeWithNewIds,
  createNode,
  generateNodeId,
  validateSchema as validateSchemaStructure,
  type FormNode,
  type FormSchema,
  type FormValues,
  type SchemaIssue,
} from '@tim-form/form-builder-core'
import type { AdapterDefinition } from '../adapters/types.js'
import { rendererKey, type RendererContext } from '../renderer/context.js'
import type { FormDesignerEmits, FormDesignerHandle, FormDesignerProps, ImportSchemaResult } from './types.js'
import { collectIds as collectTreeIds, findNodeById, hasNode, insertAfter, mutateListById, patchNode, removeNode } from './ops.js'

const HISTORY_LIMIT = 50

/**
 * 设计器运行时：受控快照（`update:schema` 唯一入口）、选中态、撤销/重做与画布上下文。
 * 契约：docs/dev/reference/form-builder-api-contract.md §1。
 */
export function useFormDesigner(
  props: FormDesignerProps,
  emit: FormDesignerEmits,
  adapter?: AdapterDefinition,
): {
  handle: FormDesignerHandle
  selectedId: import('vue').Ref<string | null>
  select(id: string | null): void
  addNode(type: string, afterId?: string | null): void
  removeNodeById(id: string): void
  cloneNodeById(id: string): void
  patchNodeById(id: string, patch: Partial<FormNode>): void
  /** 拖放三原语：插入（面板拖入或跨列表移入）、按 id 移除（移出列表）、列表内排序。 */
  insertIntoList(listId: string, node: FormNode, index: number): void
  removeFromList(listId: string, id: string): void
  moveInList(listId: string, oldIndex: number, newIndex: number): void
  updateFormConfig(patch: Partial<FormSchema['form']>): void
  resetSchema(): void
  importSchema(raw: string): ImportSchemaResult
  applyChange(next: FormSchema): void
} {
  const metas = { ...builtinTypes, ...adapter?.metas }
  const views = { ...(adapter?.views ?? {}) }
  // 适配器声明的 extensions 命名空间交给结构校验放行（如 arco / dataSourceMode）
  const declaredNamespaces = adapter?.namespaces ?? []

  const selectedId = ref<string | null>(null)
  const select = (id: string | null): void => {
    selectedId.value = id
    emit('select', id)
  }

  // 内部最新 Schema：applyChange 立即更新，保证同一手势内连续操作（跨列表拖放的 removed→added）
  // 都基于最新状态，而 props.schema 要等父组件重渲染才变化。
  // shallowRef：FormSchema 为递归 JSON 树，深层 unwrap 会无限展开（TS2589），整条替换也无需深响应。
  // toRaw 归一化：宿主以深 ref 持有 Schema 经 v-model 回传时得到的是代理对象，
  // 与内部快照（原始对象）身份不一致会误触 watch 的重置分支清空撤销历史——入口处统一还原原始引用。
  const current = shallowRef<FormSchema>(toRaw(props.schema))
  const history = shallowRef<FormSchema[]>([current.value])
  const pointer = ref(0)
  // FormSchema 是递归 JSON 树，Vue 3.3 的 watch 泛型会无限展开（TS2589）；以 unknown 断开推断
  watch(
    () => props.schema as unknown,
    (value) => {
      const schema = toRaw(value) as FormSchema
      if (schema === current.value) return
      current.value = schema
      if (selectedId.value && !hasNode(schema, selectedId.value)) select(null)
      const top = history.value[pointer.value]
      if (schema !== top) {
        history.value = [schema]
        pointer.value = 0
      }
    },
  )

  const applyChange = (next: FormSchema): void => {
    current.value = next
    history.value = [...history.value.slice(0, pointer.value + 1), next].slice(-HISTORY_LIMIT)
    pointer.value = history.value.length - 1
    emit('update:schema', next)
  }

  const undo = (): void => {
    if (pointer.value > 0) {
      pointer.value -= 1
      emit('update:schema', history.value[pointer.value] as FormSchema)
    }
  }
  const redo = (): void => {
    if (pointer.value < history.value.length - 1) {
      pointer.value += 1
      emit('update:schema', history.value[pointer.value] as FormSchema)
    }
  }

  const createNodeFor = (type: string): FormNode => {
    const meta = metas[type]
    if (!meta) throw new Error(`[form-builder] 未注册的节点类型 "${type}"`)
    const taken = collectTreeIds(current.value.nodes)
    let id = generateNodeId()
    while (taken.has(id)) id = generateNodeId()
    return createNode(type, id, meta)
  }

  const addNode = (type: string, afterId: string | null = selectedId.value): void => {
    const node = createNodeFor(type)
    applyChange(insertAfter(current.value, afterId, node))
    select(node.id)
  }

  const removeNodeById = (id: string): void => {
    applyChange(removeNode(current.value, id))
    if (selectedId.value === id) select(null)
  }

  const cloneNodeById = (id: string): void => {
    const node = findNodeById(current.value, id)
    if (!node) return
    const taken = collectTreeIds(current.value.nodes)
    const copy = cloneNodeWithNewIds(node, taken)
    applyChange(insertAfter(current.value, id, copy))
    select(copy.id)
  }

  const patchNodeById = (id: string, patch: Partial<FormNode>): void => {
    applyChange(patchNode(current.value, id, patch))
  }

  const insertIntoList = (listId: string, node: FormNode, index: number): void => {
    applyChange(mutateListById(current.value, listId, (nodes) => {
      const next = [...nodes]
      const at = Math.max(0, Math.min(index, next.length))
      next.splice(at, 0, node)
      return next
    }))
  }

  const removeFromList = (listId: string, id: string): void => {
    applyChange(mutateListById(current.value, listId, (nodes) => nodes.filter((n) => n.id !== id)))
  }

  const moveInList = (listId: string, oldIndex: number, newIndex: number): void => {
    applyChange(mutateListById(current.value, listId, (nodes) => {
      const next = [...nodes]
      const from = Math.max(0, Math.min(oldIndex, next.length - 1))
      const to = Math.max(0, Math.min(newIndex, next.length - 1))
      const [item] = next.splice(from, 1)
      if (item) next.splice(to, 0, item)
      return next
    }))
  }

  const updateFormConfig = (patch: Partial<FormSchema['form']>): void => {
    applyChange({ ...current.value, form: { ...current.value.form, ...patch } })
  }

  const resetSchema = (): void => {
    applyChange({ ...current.value, nodes: [] })
    select(null)
  }

  const importSchema = (raw: string): ImportSchemaResult => {
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch (err) {
      return { ok: false, issues: [{ path: '', code: 'schema.json.parse', message: `JSON 解析失败：${(err as Error).message}`, severity: 'error' }] }
    }
    const issues = validateSchemaStructure(parsed, { declaredNamespaces })
    const blocking = issues.filter((i) => i.severity === 'error')
    if (blocking.length > 0) return { ok: false, issues }
    applyChange(parsed as FormSchema)
    select(null)
    return { ok: true, issues }
  }

  // 画布复用字段视图：提供设计态渲染上下文（值仅存在设计器内部，不影响 Schema）
  const designValues = reactive({}) as FormValues
  const canvasContext: RendererContext = {
    values: designValues,
    setValue: (id, value) => {
      designValues[id] = value as FormValues[string]
    },
    disabled: computed(() => false),
    services: {},
    metas,
    views,
    showHidden: true,
    designing: true,
    issues: computed(() => ({})),
    // 画布无联动执行器：集合恒空、provider 字段维持空选项（useFieldOptions 本地回退）
    reactionHidden: shallowRef(new Set<string>()),
    reactionDisabled: shallowRef(new Set<string>()),
    fieldOptions: {},
    uploadingFields: shallowRef(new Set<string>()),
    failedFields: shallowRef(new Set<string>()),
    markUploadStatus: () => {},
  }
  provide(rendererKey, canvasContext)

  const handle: FormDesignerHandle = {
    getSchema: () => JSON.parse(JSON.stringify(current.value)) as FormSchema,
    validateSchema: () => validateSchemaStructure(current.value, { declaredNamespaces }),
    importSchema,
    undo,
    redo,
  }

  return {
    handle,
    selectedId,
    select,
    addNode,
    removeNodeById,
    cloneNodeById,
    patchNodeById,
    insertIntoList,
    removeFromList,
    moveInList,
    updateFormConfig,
    resetSchema,
    importSchema,
    applyChange,
  }
}
