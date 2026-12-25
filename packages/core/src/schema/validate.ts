import { builtinTypes } from '../registry/builtin.js'
import type {
  FormLayout,
  FormSize,
  LabelAlign,
  SchemaIssue,
  SchemaIssueSeverity,
  ValidationType,
  ValidationTrigger,
  WidgetTypeMeta,
} from './types.js'
import { NODE_ID_PATTERN } from './types.js'
import { SchemaIssueCode, error, issue, warning } from './issues.js'

export interface ValidateOptions {
  /** 缺省为内置 18 类。 */
  registry?: Record<string, WidgetTypeMeta>
  /** 已由适配器声明的 `extensions` 命名空间；`legacy` 与 `business:*` 始终允许。 */
  declaredNamespaces?: string[]
  /** 布局嵌套深度上限，缺省 5。 */
  maxDepth?: number
  /** 设计器可降为 `warning` 以显示占位；渲染/提交路径保持 `error`。 */
  unknownTypeSeverity?: SchemaIssueSeverity
  /** 联动执行器已注册时为 true，否则存在 reactions/provider 给出能力未启用警告。 */
  reactionsEnabled?: boolean
}

const LAYOUTS: FormLayout[] = ['vertical', 'horizontal', 'inline']
const SIZES: FormSize[] = ['small', 'medium', 'large']
const ALIGNS: LabelAlign[] = ['left', 'right']
const RULE_TYPES: ValidationType[] = ['string', 'number', 'boolean', 'array', 'object', 'email', 'url', 'ip']
const TRIGGERS: ValidationTrigger[] = ['change', 'blur']
const VALIDATOR_ID = /^[A-Za-z][\w.-]*$/

/** 各类型 props 的枚举约束；未列出的键不做值域校验。 */
const PROP_ENUMS: Record<string, Record<string, readonly string[]>> = {

  'radio': { direction: ['horizontal', 'vertical'] },
  'checkbox': { direction: ['horizontal', 'vertical'] },
  'rate': { size: ['small', 'medium', 'large'] },
  'date-picker': { mode: ['date', 'week', 'month', 'quarter', 'year'] },
  'upload': { listType: ['picture', 'text'] },
  'button': {
    variant: ['primary', 'secondary', 'outline', 'dashed', 'text'],
    status: ['normal', 'success', 'warning', 'danger'],
    shape: ['square', 'round', 'circle'],
    size: ['small', 'medium', 'large'],
  },
  'typography': { variant: ['primary', 'secondary', 'success', 'warning', 'danger'] },
  'divider': { orientation: ['left', 'center', 'right'], lineType: ['solid', 'dashed', 'dotted'] },
  'grid': {
    align: ['start', 'center', 'end', 'stretch'],
    justify: ['start', 'center', 'end', 'space-around', 'space-between'],
  },
}

/** 布尔 props：值必须为 boolean。 */
const PROP_BOOLEANS: Record<string, readonly string[]> = {
  'input': ['clearable'],
  'textarea': ['clearable'],
  'select': ['multiple', 'allowCreate', 'allowSearch'],
  'switch': [],
  'date-picker': ['range', 'showTime'],
  'cascader': ['multiple', 'checkStrictly', 'pathMode'],
  'upload': ['multiple', 'draggable'],
}

/** 数字 props：值必须为有限数字。 */
const PROP_NUMBERS: Record<string, readonly string[]> = {
  'upload': ['limit', 'maxSizeMb', 'maxConcurrent'],
}

const FORBIDDEN_KEYS = /^(__proto__|constructor|prototype)$/i
const SECRET_KEYS = /token|authorization|secret|password/i
const SCRIPT_PATTERN = /\bfunction\b|=>|\beval\b/

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isJsonValue = (v: unknown): boolean =>
  v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (Array.isArray(v) && v.every(isJsonValue)) || (isPlainObject(v) && Object.values(v).every(isJsonValue))

export function validateSchema(input: unknown, options: ValidateOptions = {}): SchemaIssue[] {
  const issues: SchemaIssue[] = []
  const registry = options.registry ?? builtinTypes
  const maxDepth = options.maxDepth ?? 5
  const unknownSeverity: SchemaIssueSeverity = options.unknownTypeSeverity ?? 'error'
  const declared = new Set([...(options.declaredNamespaces ?? []), 'legacy'])

  if (!isPlainObject(input)) {
    return [error('', SchemaIssueCode.VersionUnsupported, 'Schema 必须是 JSON 对象')]
  }
  if (input.schemaVersion !== 1) {
    issues.push(error('/schemaVersion', SchemaIssueCode.VersionUnsupported, `不支持的协议版本：${JSON.stringify(input.schemaVersion)}，当前仅支持 1`))
    return issues
  }

  validateExtensions(input.extensions, '/extensions', declared, issues)
  validateForm(input.form, issues)
  if (input.dataSources !== undefined && !isPlainObject(input.dataSources)) {
    issues.push(error('/dataSources', SchemaIssueCode.ConfigInvalid, 'dataSources 必须是对象'))
  }
  if (!Array.isArray(input.nodes)) {
    issues.push(error('/nodes', SchemaIssueCode.NodeInvalid, 'nodes 必须是数组'))
    return issues
  }

  const seenIds = new Map<string, string>()
  const seenRegionIds = new Map<string, string>()
  const reactionRefs: ReactionRef[] = []
  input.nodes.forEach((n, i) => validateNode(n, `/nodes/${i}`, 0, issues, ctx()))
  validateReactionRefs(reactionRefs, seenIds, issues)
  return issues

  function ctx() {
    return { registry, maxDepth, unknownSeverity, declared, seenIds, seenRegionIds, reactionRefs, reactionsEnabled: options.reactionsEnabled ?? false }
  }

  function validateForm(form: unknown, out: SchemaIssue[]) {
    if (!isPlainObject(form)) {
      out.push(error('/form', SchemaIssueCode.ConfigInvalid, 'form 必须是对象'))
      return
    }
    if (!LAYOUTS.includes(form.layout as FormLayout)) out.push(error('/form/layout', SchemaIssueCode.ConfigInvalid, `layout 必须是 ${LAYOUTS.join(' / ')}`))
    if (form.size !== undefined && !SIZES.includes(form.size as FormSize)) out.push(error('/form/size', SchemaIssueCode.ConfigInvalid, `size 必须是 ${SIZES.join(' / ')}`))
    if (form.labelAlign !== undefined && !ALIGNS.includes(form.labelAlign as LabelAlign)) out.push(error('/form/labelAlign', SchemaIssueCode.ConfigInvalid, `labelAlign 必须是 ${ALIGNS.join(' / ')}`))
    validateExtensions(form.extensions, '/form/extensions', declared, out)
  }
}

/** 遍历中收集的合法 reaction；遍历结束后统一做存在性 / 环 / 冲突检查。 */
interface ReactionRef {
  path: string
  spec: Record<string, unknown>
}

interface Ctx {
  registry: Record<string, WidgetTypeMeta>
  maxDepth: number
  unknownSeverity: SchemaIssueSeverity
  declared: Set<string>
  seenIds: Map<string, string>
  seenRegionIds: Map<string, string>
  reactionRefs: ReactionRef[]
  reactionsEnabled: boolean
}

function validateNode(node: unknown, path: string, depth: number, out: SchemaIssue[], ctx: Ctx): void {
  if (!isPlainObject(node)) {
    out.push(error(path, SchemaIssueCode.NodeInvalid, '节点必须是对象'))
    return
  }
  if (typeof node.id !== 'string' || !NODE_ID_PATTERN.test(node.id)) {
    out.push(error(`${path}/id`, SchemaIssueCode.NodeInvalidId, `id 必须匹配 ${NODE_ID_PATTERN.source}`))
  } else if (ctx.seenIds.has(node.id)) {
    out.push(error(`${path}/id`, SchemaIssueCode.NodeDuplicateId, `id "${node.id}" 与 ${ctx.seenIds.get(node.id)} 重复`))
  } else {
    ctx.seenIds.set(node.id, path)
  }

  const meta = typeof node.type === 'string' ? ctx.registry[node.type] : undefined
  if (!meta) {
    out.push(issue(ctx.unknownSeverity, `${path}/type`, SchemaIssueCode.NodeUnknownType, `未注册的节点类型：${JSON.stringify(node.type)}`))
  } else if (node.kind !== meta.kind) {
    out.push(error(`${path}/kind`, SchemaIssueCode.NodeInvalid, `类型 "${node.type}" 的 kind 应为 "${meta.kind}"，实际为 ${JSON.stringify(node.kind)}`))
  } else if (meta.validateNode) {
    out.push(...meta.validateNode(node as never))
  }

  if (node.label !== undefined && typeof node.label !== 'string') out.push(error(`${path}/label`, SchemaIssueCode.NodeInvalid, 'label 必须是字符串'))
  validateExtensions(node.extensions, `${path}/extensions`, ctx.declared, out)

  if (node.kind === 'layout') {
    validateLayout(node, path, depth, out, ctx)
    return
  }
  if (node.kind !== 'field') return

  if (node.props !== undefined) validateProps(node, path, out)
  for (const key of ['defaultValue'] as const) {
    if (node[key] !== undefined && !isJsonValue(node[key])) out.push(error(`${path}/${key}`, SchemaIssueCode.NodeInvalid, `${key} 必须是可 JSON 序列化的值`))
  }
  for (const key of ['required', 'disabled', 'hidden', 'hideLabel'] as const) {
    if (node[key] !== undefined && typeof node[key] !== 'boolean') out.push(error(`${path}/${key}`, SchemaIssueCode.NodeInvalid, `${key} 必须是布尔值`))
  }
  if (node.tooltip !== undefined && typeof node.tooltip !== 'string') out.push(error(`${path}/tooltip`, SchemaIssueCode.NodeInvalid, 'tooltip 必须是字符串'))
  if (node.rules !== undefined) validateRules(node.rules, `${path}/rules`, out)
  if (node.source !== undefined) validateSource(node.source, `${path}/source`, out, ctx)
  if (node.reactions !== undefined) validateReactions(node.reactions, `${path}/reactions`, out, ctx)
  scanForbidden(node, path, out)
}

function validateExtensions(ext: unknown, path: string, declared: Set<string>, out: SchemaIssue[]): void {
  if (ext === undefined) return
  if (!isPlainObject(ext) || !isJsonValue(ext)) {
    out.push(error(path, SchemaIssueCode.NodeInvalid, 'extensions 必须是可 JSON 序列化的对象'))
    return
  }
  for (const ns of Object.keys(ext)) {
    if (ns === 'legacy' || ns.startsWith('business:') || declared.has(ns)) continue
    out.push(warning(`${path}/${ns}`, SchemaIssueCode.ExtensionUnknownNamespace, `扩展命名空间 "${ns}" 未被任何已注册适配器声明，将不被解释`))
  }
}

function validateProps(node: Record<string, unknown>, path: string, out: SchemaIssue[]): void {
  const props = node.props
  if (!isPlainObject(props) || !isJsonValue(props)) {
    out.push(error(`${path}/props`, SchemaIssueCode.ConfigInvalid, 'props 必须是可 JSON 序列化的对象'))
    return
  }
  const type = node.type as string
  const enums = PROP_ENUMS[type]
  if (enums) {
    for (const [key, allowed] of Object.entries(enums)) {
      if (props[key] === undefined || allowed.length === 0) continue
      if (typeof props[key] !== 'string' || !allowed.includes(props[key] as string)) {
        out.push(error(`${path}/props/${key}`, SchemaIssueCode.ConfigInvalid, `${type}.${key} 必须是 ${allowed.join(' / ')}`))
      }
    }
  }
  for (const key of PROP_BOOLEANS[type] ?? []) {
    if (props[key] !== undefined && typeof props[key] !== 'boolean') out.push(error(`${path}/props/${key}`, SchemaIssueCode.ConfigInvalid, `${type}.${key} 必须是布尔值`))
  }
  for (const key of PROP_NUMBERS[type] ?? []) {
    if (props[key] !== undefined && (typeof props[key] !== 'number' || !Number.isFinite(props[key]))) out.push(error(`${path}/props/${key}`, SchemaIssueCode.ConfigInvalid, `${type}.${key} 必须是数字`))
  }
}

function validateRules(rules: unknown, path: string, out: SchemaIssue[]): void {
  if (!Array.isArray(rules)) {
    out.push(error(path, SchemaIssueCode.RuleInvalid, 'rules 必须是数组'))
    return
  }
  rules.forEach((r, i) => {
    const p = `${path}/${i}`
    if (!isPlainObject(r)) { out.push(error(p, SchemaIssueCode.RuleInvalid, '规则必须是对象')); return }
    if (r.type !== undefined && !RULE_TYPES.includes(r.type as ValidationType)) out.push(error(`${p}/type`, SchemaIssueCode.RuleInvalid, `type 必须是 ${RULE_TYPES.join(' / ')}`))
    if (r.required !== undefined && typeof r.required !== 'boolean') out.push(error(`${p}/required`, SchemaIssueCode.RuleInvalid, 'required 必须是布尔值'))
    for (const k of ['min', 'max'] as const) if (r[k] !== undefined && (typeof r[k] !== 'number' || !Number.isFinite(r[k]))) out.push(error(`${p}/${k}`, SchemaIssueCode.RuleInvalid, `${k} 必须是有限数字`))
    if (r.message !== undefined && typeof r.message !== 'string') out.push(error(`${p}/message`, SchemaIssueCode.RuleInvalid, 'message 必须是字符串'))
    if (r.trigger !== undefined && (!Array.isArray(r.trigger) || !r.trigger.every((t) => TRIGGERS.includes(t as ValidationTrigger)))) out.push(error(`${p}/trigger`, SchemaIssueCode.RuleInvalid, `trigger 必须是 ${TRIGGERS.join(' / ')} 的数组`))
    if (r.validatorId !== undefined && (typeof r.validatorId !== 'string' || !VALIDATOR_ID.test(r.validatorId))) out.push(error(`${p}/validatorId`, SchemaIssueCode.RuleInvalid, `validatorId 必须匹配 ${VALIDATOR_ID.source}`))
  })
}

function validateSource(source: unknown, path: string, out: SchemaIssue[], ctx: Ctx): void {
  if (!isPlainObject(source)) { out.push(error(path, SchemaIssueCode.ConfigInvalid, 'source 必须是对象')); return }
  if (source.kind !== 'static' && source.kind !== 'provider') out.push(error(`${path}/kind`, SchemaIssueCode.ConfigInvalid, 'source.kind 必须是 static / provider'))
  if (source.options !== undefined && !Array.isArray(source.options)) out.push(error(`${path}/options`, SchemaIssueCode.ConfigInvalid, 'source.options 必须是数组'))
  if (source.providerId !== undefined && typeof source.providerId !== 'string') out.push(error(`${path}/providerId`, SchemaIssueCode.ConfigInvalid, 'providerId 必须是字符串'))
  if (source.kind === 'provider' && !ctx.reactionsEnabled) out.push(warning(path, SchemaIssueCode.CapabilityReactionsDisabled, '动态数据源需要联动/提供器执行器，当前未启用'))
  if (source.params !== undefined && !isJsonValue(source.params)) out.push(error(`${path}/params`, SchemaIssueCode.ConfigInvalid, 'params 必须是可 JSON 序列化的对象'))
}

function validateReactions(reactions: unknown, path: string, out: SchemaIssue[], ctx: Ctx): void {
  if (!Array.isArray(reactions)) { out.push(error(path, SchemaIssueCode.ConfigInvalid, 'reactions 必须是数组')); return }
  if (!ctx.reactionsEnabled && reactions.length > 0) out.push(warning(path, SchemaIssueCode.CapabilityReactionsDisabled, '联动执行器未注册，该配置不会被生效'))
  reactions.forEach((r, i) => {
    const p = `${path}/${i}`
    if (!isPlainObject(r) || !Array.isArray(r.watch) || !Array.isArray(r.actions)) { out.push(error(p, SchemaIssueCode.ConfigInvalid, '联动必须包含 watch[] 与 actions[]')); return }
    if (r.watch.length === 0) out.push(error(`${p}/watch`, SchemaIssueCode.ConfigInvalid, '联动 watch 不能为空'))
    r.watch.forEach((w, j) => {
      if (typeof w !== 'string') out.push(error(`${p}/watch/${j}`, SchemaIssueCode.ConfigInvalid, '联动 watch 元素必须是字符串'))
    })
    r.actions.forEach((a, j) => {
      if (!isPlainObject(a) || typeof a.target !== 'string' || !a.target) {
        out.push(error(`${p}/actions/${j}/target`, SchemaIssueCode.ConfigInvalid, '动作缺少有效的 target'))
        return
      }
      if (a.kind === 'reloadOptions' && (typeof a.providerId !== 'string' || !a.providerId)) {
        out.push(error(`${p}/actions/${j}/providerId`, SchemaIssueCode.ConfigInvalid, 'reloadOptions 动作必须提供非空 providerId'))
      }
    })
    // watch 结构不合法（空或含非字符串）时不再做存在性 / 环 / 冲突检查，避免级联噪音。
    if (r.watch.length > 0 && r.watch.every((w) => typeof w === 'string')) ctx.reactionRefs.push({ path: p, spec: r })
  })
}

/** 依赖图写边：watch 字段 → setValue / reloadOptions 的 target；`order` 为所属 reaction 的声明序号。 */
interface WriteEdge {
  from: string
  to: string
  order: number
  path: string
}

/**
 * 联动引用检查（总是执行，不依赖 reactionsEnabled，全部 error 级 ConfigInvalid）：
 * when 叶子 field 必须在本条 watch 中；watch 元素与 actions[].target 必须是已存在字段；
 * 依赖图 DFS 找环；同一 target 的多个 setValue 常量必须深度相等。
 */
function validateReactionRefs(refs: ReactionRef[], seenIds: Map<string, string>, out: SchemaIssue[]): void {
  const invalid = (path: string, message: string) => out.push(error(path, SchemaIssueCode.ConfigInvalid, message))
  const actionsOf = (spec: Record<string, unknown>): unknown[] => (Array.isArray(spec.actions) ? spec.actions : [])
  const collectFields = (cond: unknown, into: string[]): void => {
    if (!isPlainObject(cond)) return
    if (typeof cond.field === 'string') into.push(cond.field)
    for (const key of ['all', 'any'] as const) if (Array.isArray(cond[key])) cond[key].forEach((c) => collectFields(c, into))
  }

  refs.forEach(({ path, spec }) => {
    const watch = spec.watch as string[]
    const actions = actionsOf(spec)
    if (spec.when !== undefined) {
      const fields: string[] = []
      collectFields(spec.when, fields)
      const missing = fields.find((f) => !watch.includes(f))
      if (missing !== undefined) invalid(`${path}/when`, `联动条件引用的字段 "${missing}" 必须出现在 watch 中`)
    }
    watch.forEach((w, j) => {
      if (!seenIds.has(w)) invalid(`${path}/watch/${j}`, `联动引用了不存在的字段 "${w}"`)
    })
    actions.forEach((a, j) => {
      if (isPlainObject(a) && typeof a.target === 'string' && !seenIds.has(a.target)) invalid(`${path}/actions/${j}/target`, `联动引用了不存在的字段 "${a.target}"`)
    })
  })

  // 环检测：setVisible / setDisabled 不写值，不入图。
  const edges: WriteEdge[] = []
  refs.forEach(({ path, spec }, order) => {
    actionsOf(spec).forEach((a) => {
      if (!isPlainObject(a) || (a.kind !== 'setValue' && a.kind !== 'reloadOptions') || typeof a.target !== 'string') return
      for (const w of spec.watch as string[]) edges.push({ from: w, to: a.target, order, path })
    })
  })
  const adjacency = new Map<string, WriteEdge[]>()
  for (const e of edges) {
    const list = adjacency.get(e.from)
    if (list) list.push(e)
    else adjacency.set(e.from, [e])
  }
  const state = new Map<string, 1 | 2>()
  const stack: WriteEdge[] = []
  const dfs = (node: string): void => {
    state.set(node, 1)
    for (const e of adjacency.get(node) ?? []) {
      const s = state.get(e.to)
      if (s === 2) continue
      if (s === 1) {
        const ring = [...stack.slice(Math.max(0, stack.findIndex((x) => x.from === e.to))), e]
        const head = ring.reduce((m, x) => (x.order < m.order ? x : m))
        const k = ring.indexOf(head)
        const ordered = [...ring.slice(k), ...ring.slice(0, k)]
        invalid(head.path, `联动依赖存在循环：${[head.from, ...ordered.map((x) => x.to)].join(' → ')}`)
        continue
      }
      stack.push(e)
      dfs(e.to)
      stack.pop()
    }
    state.set(node, 2)
  }
  for (const e of edges) if (!state.has(e.from)) dfs(e.from)

  // 冲突检测：同一 target 多个 setValue 常量深度不等时，对后出现者报错；相同常量不报。
  const setValueSeen = new Map<string, string[]>()
  refs.forEach(({ path, spec }) => {
    actionsOf(spec).forEach((a, j) => {
      if (!isPlainObject(a) || a.kind !== 'setValue' || typeof a.target !== 'string') return
      const serialized = JSON.stringify(a.value)
      const prior = setValueSeen.get(a.target) ?? []
      const differs = prior.find((s) => s !== serialized)
      if (differs !== undefined) invalid(`${path}/actions/${j}`, `联动赋值存在冲突：字段 "${a.target}" 被赋以不同常量（${differs} 与 ${serialized}）`)
      prior.push(serialized)
      setValueSeen.set(a.target, prior)
    })
  })
}

function validateLayout(node: Record<string, unknown>, path: string, depth: number, out: SchemaIssue[], ctx: Ctx): void {
  const type = node.type as string
  if (depth >= ctx.maxDepth) out.push(error(path, SchemaIssueCode.LayoutTooDeep, `布局嵌套深度超过 ${ctx.maxDepth}`))
  if (node.props !== undefined) validateProps(node, path, out)
  if (!Array.isArray(node.regions)) { out.push(error(`${path}/regions`, SchemaIssueCode.NodeInvalid, '布局节点必须有 regions 数组')); return }
  let rowSum = 0
  let rowIndex = 0
  node.regions.forEach((region, i) => {
    const rp = `${path}/regions/${i}`
    if (!isPlainObject(region)) { out.push(error(rp, SchemaIssueCode.NodeInvalid, '区域必须是对象')); return }
    if (typeof region.id !== 'string' || !region.id) {
      out.push(error(`${rp}/id`, SchemaIssueCode.NodeInvalid, '区域 id 必须是非空字符串'))
    } else if (ctx.seenRegionIds.has(region.id)) {
      out.push(error(`${rp}/id`, SchemaIssueCode.NodeDuplicateId, `区域 id "${region.id}" 与 ${ctx.seenRegionIds.get(region.id)} 重复`))
    } else {
      ctx.seenRegionIds.set(region.id, rp)
    }
    if (region.label !== undefined && typeof region.label !== 'string') out.push(error(`${rp}/label`, SchemaIssueCode.NodeInvalid, '区域 label 必须是字符串'))
    if (type === 'grid') {
      if (typeof region.span !== 'number' || !Number.isInteger(region.span) || region.span < 1 || region.span > 24) {
        out.push(error(`${rp}/span`, SchemaIssueCode.LayoutInvalidSpan, 'span 必须是 1–24 的整数'))
      } else {
        rowSum += region.span
        if (rowSum >= 24) {
          if (rowSum > 24) out.push(warning(`${path}/regions`, SchemaIssueCode.LayoutSpanSum, `第 ${rowIndex + 1} 行 span 之和为 ${rowSum}，超过 24`))
          rowSum = 0
          rowIndex++
        }
      }
    }
    if (!Array.isArray(region.nodes)) { out.push(error(`${rp}/nodes`, SchemaIssueCode.NodeInvalid, '区域 nodes 必须是数组')); return }
    region.nodes.forEach((child, j) => validateNode(child, `${rp}/nodes/${j}`, depth + 1, out, ctx))
  })
  if (type === 'grid' && rowSum > 0 && rowSum !== 24) {
    out.push(warning(`${path}/regions`, SchemaIssueCode.LayoutSpanSum, `最后一行 span 之和为 ${rowSum}，不等于 24`))
  }
}

/**
 * 禁止内容扫描：危险键名、疑似凭证键名（仅 extensions.legacy 之外）、脚本样字符串（仅 props/defaultValue/source/rules/reactions）。
 */
function scanForbidden(node: Record<string, unknown>, path: string, out: SchemaIssue[]): void {
  const walkKeys = (v: unknown, p: string): void => {
    if (Array.isArray(v)) return v.forEach((x, i) => walkKeys(x, `${p}/${i}`))
    if (!isPlainObject(v)) return
    for (const [k, val] of Object.entries(v)) {
      if (FORBIDDEN_KEYS.test(k)) out.push(error(`${p}/${k}`, SchemaIssueCode.ForbiddenContent, `禁止的键名 "${k}"`))
      else if (SECRET_KEYS.test(k)) out.push(error(`${p}/${k}`, SchemaIssueCode.ForbiddenContent, `Schema 中不得保存凭证相关键 "${k}"`))
      else walkKeys(val, `${p}/${k}`)
    }
  }
  const { extensions, ...rest } = node
  walkKeys(rest, path)
  if (extensions !== undefined) {
    const { legacy, ...other } = extensions as Record<string, unknown>
    walkKeys(other, `${path}/extensions`)
    void legacy
  }
  const scanScripts = (v: unknown, p: string): void => {
    if (typeof v === 'string') {
      if (SCRIPT_PATTERN.test(v)) out.push(error(p, SchemaIssueCode.ForbiddenContent, '禁止在 Schema 中保存脚本或表达式字符串'))
      return
    }
    if (Array.isArray(v)) return v.forEach((x, i) => scanScripts(x, `${p}/${i}`))
    if (isPlainObject(v)) for (const [k, val] of Object.entries(v)) scanScripts(val, `${p}/${k}`)
  }
  for (const key of ['props', 'defaultValue', 'source', 'rules', 'reactions'] as const) {
    if (node[key] !== undefined) scanScripts(node[key], `${path}/${key}`)
  }
}

export { PROP_ENUMS as builtinPropEnums }
