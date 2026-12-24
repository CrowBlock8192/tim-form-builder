import { computed, provide, reactive, ref, shallowRef, watch } from 'vue'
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
} from '@tim/form-builder-core'
import type { AdapterDefinition } from '../adapters/types.js'
import { rendererKey, type RendererContext } from '../renderer/context.js'
import type { FormDesignerEmits, FormDesignerHandle, FormDesignerProps, ImportSchemaResult } from './types.js'
import { collectIds as collectTreeIds, findNodeById, hasNode, insertAfter, patchNode, removeNode, replaceList } from './ops.js'

const HISTORY_LIMIT = 50

/**
 * 设计器运行时：受控快照（`update:schema` 唯一入口）、选中态、撤销/重做与画布上下文。
 * 契约：docs/analyze/form-builder-api-contract.md §1。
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
  replaceListById(listId: string, nodes: FormNode[]): void
  updateFormConfig(patch: Partial<FormSchema['form']>): void
  resetSchema(): void
  importSchema(raw: string): ImportSchemaResult
  applyChange(next: FormSchema): void
} {
  const metas = { ...builtinTypes, ...adapter?.metas }
  const views = { ...(adapter?.views ?? {}) }

  const selectedId = ref<string | null>(null)
  const select = (id: string | null): void => {
    selectedId.value = id
    emit('select', id)
  }

  // 快照历史：applyChange 入栈；外部整对象替换重置历史。
  // shallowRef：FormSchema 为递归 JSON 树，深响应式 unwrap 会无限展开（TS2589），历史只整条替换也无需深响应。
  const history = shallowRef<FormSchema[]>([props.schema])
  const pointer = ref(0)
  // FormSchema 是递归 JSON 树，Vue 3.3 的 watch 泛型会无限展开（TS2589）；以 unknown 断开推断
  watch(
    () => props.schema as unknown,
    (value) => {
      const schema = value as FormSchema
      if (selectedId.value && !hasNode(schema, selectedId.value)) select(null)
      const top = history.value[pointer.value]
      if (schema !== top) {
        history.value = [schema]
        pointer.value = 0
      }
    },
  )

  const applyChange = (next: FormSchema): void => {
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
    const taken = collectTreeIds(props.schema.nodes)
    let id = generateNodeId()
    while (taken.has(id)) id = generateNodeId()
    return createNode(type, id, meta)
  }

  const addNode = (type: string, afterId: string | null = selectedId.value): void => {
    const node = createNodeFor(type)
    applyChange(insertAfter(props.schema, afterId, node))
    select(node.id)
  }

  const removeNodeById = (id: string): void => {
    applyChange(removeNode(props.schema, id))
    if (selectedId.value === id) select(null)
  }

  const cloneNodeById = (id: string): void => {
    const node = findNodeById(props.schema, id)
    if (!node) return
    const taken = collectTreeIds(props.schema.nodes)
    const copy = cloneNodeWithNewIds(node, taken)
    applyChange(insertAfter(props.schema, id, copy))
    select(copy.id)
  }

  const patchNodeById = (id: string, patch: Partial<FormNode>): void => {
    applyChange(patchNode(props.schema, id, patch))
  }

  const replaceListById = (listId: string, nodes: FormNode[]): void => {
    applyChange(replaceList(props.schema, listId, nodes))
  }

  const updateFormConfig = (patch: Partial<FormSchema['form']>): void => {
    applyChange({ ...props.schema, form: { ...props.schema.form, ...patch } })
  }

  const resetSchema = (): void => {
    applyChange({ ...props.schema, nodes: [] })
    select(null)
  }

  const importSchema = (raw: string): ImportSchemaResult => {
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch (err) {
      return { ok: false, issues: [{ path: '', code: 'schema.json.parse', message: `JSON 解析失败：${(err as Error).message}`, severity: 'error' }] }
    }
    const issues = validateSchemaStructure(parsed)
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
    issues: computed(() => ({})),
    uploadingFields: shallowRef(new Set<string>()),
    markUploading: () => {},
  }
  provide(rendererKey, canvasContext)

  const handle: FormDesignerHandle = {
    getSchema: () => JSON.parse(JSON.stringify(props.schema)) as FormSchema,
    validateSchema: () => validateSchemaStructure(props.schema),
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
    replaceListById,
    updateFormConfig,
    resetSchema,
    importSchema,
    applyChange,
  }
}
