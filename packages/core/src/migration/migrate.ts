import type { FormNode, FormSchema, JsonObject, JsonValue, MigrationResult, SchemaIssue, WidgetTypeMeta } from '../schema/types.js'
import { NODE_ID_PATTERN } from '../schema/types.js'
import { SchemaIssueCode, error, hasErrors, warning } from '../schema/issues.js'
import { validateSchema } from '../schema/validate.js'
import { isBuiltinType } from '../registry/builtin.js'
import { LegacyIssueCode, deepClone, isNum, isObj, pick, type Dict, type MigrateState } from './codes.js'
import { mapDefaultValue, mapRules } from './rules.js'
import { mapProps, mapSource } from './props.js'

export { LegacyIssueCode } from './codes.js'

const LAYOUTS = ['vertical', 'horizontal', 'inline']
const SIZES = ['small', 'medium', 'large']
const ALIGNS = ['left', 'right']
const LAYOUT_TYPES = new Set(['grid', 'tab'])
const DISPLAY_TYPES = new Set(['button', 'typography', 'divider'])
const MAX_DEPTH = 5
/** 所有字段类型都会消费的通用 config 键。 */
const COMMON_KEYS = ['label', 'tooltip', 'hideLabel', 'required', 'disabled', 'hideComponent', 'trigger', 'rules', 'defaultValue', 'actions']

export interface MigrateOptions {
  /** 宿主扩展的节点类型注册表（内置 18 类之外的类型）；未注册类型仍保留节点并警告。 */
  registry?: Record<string, WidgetTypeMeta>
  /** 已声明的 `extensions` 命名空间，缺省 `['arco']`。 */
  declaredNamespaces?: string[]
}

/**
 * 旧 Schema → schemaVersion 1。已是 v1 的输入原样返回（深拷贝，仍跑结构校验）；无法识别或不支持的版本返回错误。
 */
export function migrateSchema(input: unknown, options: MigrateOptions = {}): MigrationResult {
  const validateOptions = { registry: options.registry, declaredNamespaces: options.declaredNamespaces ?? ['arco'] }
  if (isObj(input) && 'schemaVersion' in input) {
    if (input.schemaVersion === 1) {
      const issues = validateSchema(input, validateOptions)
      return hasErrors(issues)
        ? { ok: false, errors: issues.filter((i) => i.severity === 'error'), warnings: issues.filter((i) => i.severity === 'warning') }
        : { ok: true, schema: deepClone(input) as unknown as FormSchema, warnings: [] }
    }
    return fail([error('/schemaVersion', SchemaIssueCode.VersionUnsupported, `不支持的协议版本：${JSON.stringify(input.schemaVersion)}`)])
  }
  if (isObj(input) && Array.isArray(input.widgetsConfig)) return migrateLegacy(input, options, validateOptions.declaredNamespaces)
  return fail([error('', LegacyIssueCode.Unrecognized, '无法识别的 Schema：既无 schemaVersion 也无 widgetsConfig')])
}

const fail = (errors: SchemaIssue[]): MigrationResult => ({ ok: false, errors, warnings: [] })

function migrateLegacy(input: Dict, options: MigrateOptions, declaredNamespaces: string[]): MigrationResult {
  const s: MigrateState = { seenIds: new Map(), errors: [], warnings: [], registry: options.registry }
  const form = migrateForm(isObj(input.formConfig) ? input.formConfig : {})
  const extensions = migrateTopExtensions(input, s)
  const nodes = (input.widgetsConfig as unknown[])
    .map((w, i) => toNode(w, `/nodes/${i}`, 0, s))
    .filter((n): n is FormNode => n !== undefined)

  const schema: Dict = { schemaVersion: 1, form, nodes }
  if (extensions) schema.extensions = extensions
  const check = validateSchema(schema, { registry: options.registry, declaredNamespaces, unknownTypeSeverity: 'warning' })
  s.errors.push(...check.filter((i) => i.severity === 'error'))
  s.warnings.push(...check.filter((i) => i.severity === 'warning'))
  return s.errors.length
    ? { ok: false, errors: dedupe(s.errors), warnings: dedupe(s.warnings) }
    : { ok: true, schema: schema as unknown as FormSchema, warnings: dedupe(s.warnings) }
}

/** 迁移器与结构校验可能对同一位置报告同一问题码（如重复 ID、嵌套过深），按 `path|code` 去重。 */
function dedupe(issues: SchemaIssue[]): SchemaIssue[] {
  const seen = new Set<string>()
  return issues.filter((i) => {
    const key = `${i.path}|${i.code}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function migrateForm(fc: Dict): Dict {
  const form: Dict = { layout: LAYOUTS.includes(fc.layout as string) ? fc.layout : 'vertical' }
  if (SIZES.includes(fc.size as string)) form.size = fc.size
  if (ALIGNS.includes(fc.labelAlign as string)) form.labelAlign = fc.labelAlign
  const arco: Dict = {}
  if (isNum(fc.labelSpan)) arco.labelSpan = fc.labelSpan
  if (isNum(fc.wrapperSpan)) arco.wrapperSpan = fc.wrapperSpan
  if (Object.keys(arco).length) form.extensions = { arco }
  return form
}

function migrateTopExtensions(input: Dict, s: MigrateState): JsonObject | undefined {
  const legacy: Dict = {}
  const ds = isObj(input.dataSourcesConfig) ? input.dataSourcesConfig : {}
  if (Array.isArray(ds.remote) && ds.remote.length) {
    legacy.dataSourcesConfig = { remote: ds.remote as JsonValue }
    s.warnings.push(warning('/extensions/legacy/dataSourcesConfig/remote', LegacyIssueCode.LinkageUnsupported, 'dataSourcesConfig.remote 非空，旧版无运行时实现，已保留'))
  }
  if (isObj(ds.variable) && Object.keys(ds.variable).length) {
    legacy.dataSourcesConfig = { ...((legacy.dataSourcesConfig as Dict | undefined) ?? {}), variable: ds.variable as JsonValue }
    s.warnings.push(warning('/extensions/legacy/dataSourcesConfig/variable', LegacyIssueCode.LinkageUnsupported, 'dataSourcesConfig.variable 非空，旧版无运行时实现，已保留'))
  }
  if (Array.isArray(input.widgetActionConfig) && input.widgetActionConfig.length) {
    legacy.widgetActionConfig = input.widgetActionConfig as JsonValue
    s.warnings.push(warning('/extensions/legacy/widgetActionConfig', LegacyIssueCode.LinkageUnsupported, 'widgetActionConfig 非空，旧版无运行时实现，已保留'))
  }
  return Object.keys(legacy).length ? { legacy: legacy as JsonObject } : undefined
}

function kindOf(type: string, registry: MigrateState['registry']): FormNode['kind'] {
  if (LAYOUT_TYPES.has(type)) return 'layout'
  if (DISPLAY_TYPES.has(type)) return 'display'
  return registry?.[type]?.kind ?? 'field'
}

const KIND_LABEL: Record<FormNode['kind'], string> = { layout: '布局节点', display: '展示节点', field: '字段节点' }

function toNode(w: unknown, path: string, depth: number, s: MigrateState): FormNode | undefined {
  if (!isObj(w)) {
    s.errors.push(error(path, SchemaIssueCode.NodeInvalid, '节点必须是对象'))
    return undefined
  }
  const type = typeof w.type === 'string' ? w.type : ''
  const config = isObj(w.config) ? w.config : {}
  const node: Dict = { kind: kindOf(type, s.registry), id: '', type }
  const knownType = isBuiltinType(type) || !!s.registry?.[type]

  if (typeof w.uid !== 'string' || !NODE_ID_PATTERN.test(w.uid)) {
    s.errors.push(error(`${path}/id`, SchemaIssueCode.NodeInvalidId, `uid "${String(w.uid)}" 不合法，须匹配 ${NODE_ID_PATTERN.source}`))
  } else if (s.seenIds.has(w.uid)) {
    s.errors.push(error(`${path}/id`, SchemaIssueCode.NodeDuplicateId, `uid "${w.uid}" 与 ${s.seenIds.get(w.uid)} 重复`))
  } else {
    s.seenIds.set(w.uid, path)
  }
  node.id = typeof w.uid === 'string' ? w.uid : ''

  if (!type) s.errors.push(error(`${path}/type`, SchemaIssueCode.NodeInvalid, '节点缺少 type'))
  else if (!knownType) s.warnings.push(warning(`${path}/type`, SchemaIssueCode.NodeUnknownType, `未注册的节点类型 "${type}"，已按${KIND_LABEL[node.kind as FormNode['kind']]}保留`))

  if (node.kind === 'layout') return layoutNode(w, node, config, type, path, depth, s)
  return fieldOrDisplayNode(w, node, config, type, path, s, knownType)
}

function fieldOrDisplayNode(w: Dict, node: Dict, config: Dict, type: string, path: string, s: MigrateState, knownType: boolean): FormNode {
  const legacy: Dict = {}
  const arco: Dict = {}
  const consumed = new Set<string>(COMMON_KEYS)
  const props = mapProps(type, config, path, s, legacy, arco, consumed)
  const label = typeof config.label === 'string' ? config.label : undefined
  if (label !== undefined) node.label = label
  if (isObj(config.actions) && Object.keys(config.actions).length) {
    legacy.actions = config.actions as JsonValue
    s.warnings.push(warning(`${path}/extensions/legacy/actions`, LegacyIssueCode.LinkageUnsupported, 'actions 非空，旧版无运行时实现，已保留'))
  }
  if (props.props) node.props = props.props
  if (node.kind === 'display') {
    finishExtensions(node, arco, legacy, config, consumed, path, s, !knownType)
    return node as unknown as FormNode
  }

  if (typeof config.tooltip === 'string') node.tooltip = config.tooltip
  if (config.hideLabel === true) node.hideLabel = true
  const source = mapSource(config, path, s, legacy, consumed)
  if (source) node.source = source

  const defaultValue = mapDefaultValue(w.defaultValue, config.defaultValue, type, props.rangeMode, path, s)
  if (defaultValue !== undefined) node.defaultValue = defaultValue
  else if (type === 'switch' && props.defaultChecked) node.defaultValue = props.checkedValue ?? true

  const rules = mapRules(config.rules, config.required, config.trigger, label ?? '', path, legacy, s)
  if (rules.required) node.required = true
  if (config.disabled === true) node.disabled = true
  if (config.hideComponent === true) node.hidden = true
  if (rules.rules) node.rules = rules.rules
  finishExtensions(node, arco, legacy, config, consumed, path, s, !knownType)
  return node as unknown as FormNode
}

/** 把未识别的 config 键保留到 `extensions.legacy.config`，并按 `arco` → `legacy` 顺序写入 `extensions`。 */
function finishExtensions(node: Dict, arco: Dict, legacy: Dict, config: Dict, consumed: Set<string>, path: string, s: MigrateState, silentUnknown = false): void {
  const unknown = Object.keys(config).filter((k) => !consumed.has(k))
  if (unknown.length) {
    legacy.config = { ...(isObj(legacy.config) ? legacy.config : {}), ...pick(config, unknown) } as JsonValue
    if (!silentUnknown) s.warnings.push(warning(`${path}/extensions/legacy/config`, LegacyIssueCode.UnknownConfig, `未识别的配置键已保留：${unknown.join(', ')}`))
  }
  const ext: Dict = {}
  if (Object.keys(arco).length) ext.arco = arco
  if (Object.keys(legacy).length) ext.legacy = legacy
  if (Object.keys(ext).length) node.extensions = ext
}

function layoutNode(w: Dict, node: Dict, config: Dict, type: string, path: string, depth: number, s: MigrateState): FormNode | undefined {
  if (depth >= MAX_DEPTH) s.errors.push(error(path, SchemaIssueCode.LayoutTooDeep, `布局嵌套深度超过 ${MAX_DEPTH}`))
  const legacy: Dict = {}
  const consumed = new Set<string>()
  const props: Dict = {}
  const children = (list: unknown, regionPath: string) =>
    (Array.isArray(list) ? list : []).map((c, k) => toNode(c, `${regionPath}/nodes/${k}`, depth + 1, s)).filter((n): n is FormNode => n !== undefined)

  if (type === 'grid') {
    const cols = Array.isArray(w.cols) ? w.cols : []
    node.regions = cols.map((c, j) => {
      const col = isObj(c) ? c : {}
      const region: Dict = { id: `${node.id}-r${j}` }
      region.span = isNum(col.span) ? col.span : 24
      region.nodes = children(col.widgets, `${path}/regions/${j}`)
      return region
    })
    for (const k of ['gutter', 'align', 'justify']) {
      consumed.add(k)
      if (config[k] === undefined) continue
      if ((k === 'gutter' && config[k] === 16) || (k === 'align' && config[k] === 'stretch') || (k === 'justify' && config[k] === 'start')) continue
      props[k] = config[k]
    }
  } else {
    const panes = Array.isArray(w.panes) ? w.panes : []
    node.regions = panes.map((p, j) => {
      const pane = isObj(p) ? p : {}
      const region: Dict = { id: `${node.id}-r${j}` }
      if (typeof pane.name === 'string') region.label = pane.name
      region.nodes = children(pane.widgets, `${path}/regions/${j}`)
      return region
    })
  }
  if (Object.keys(props).length) node.props = props
  finishExtensions(node, {}, legacy, config, consumed, path, s)
  return node as unknown as FormNode
}

