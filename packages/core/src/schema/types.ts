/**
 * 公共协议类型（schemaVersion 1）。
 * 规范来源：docs/dev/reference/form-builder-schema-spec.md。
 * 本文件只包含可 JSON 序列化的数据契约，禁止出现框架、DOM 与 UI 依赖。
 */

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }
export type JsonObject = { [key: string]: JsonValue }

export const SCHEMA_VERSION = 1 as const

/** 节点 ID 约束；兼容旧版 8 位 uid。 */
export const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

export type FormLayout = 'vertical' | 'horizontal' | 'inline'
export type FormSize = 'small' | 'medium' | 'large'
export type LabelAlign = 'left' | 'right'

export interface FormConfig {
  layout: FormLayout
  size?: FormSize
  labelAlign?: LabelAlign
  /** 命名空间化扩展：`arco` / `legacy` / `business:*`。 */
  extensions?: JsonObject
}

export interface FormSchema {
  schemaVersion: typeof SCHEMA_VERSION
  form: FormConfig
  nodes: FormNode[]
  dataSources?: Record<string, DataSourceSpec>
  extensions?: JsonObject
}

export interface NodeBase {
  id: string
  type: string
  label?: string
  /** 静态隐藏：不渲染、不校验、保留值。 */
  hidden?: boolean
  hideLabel?: boolean
  tooltip?: string
  extensions?: JsonObject
}

export type FieldKind = 'field'
export type LayoutKind = 'layout'
export type DisplayKind = 'display'
export type NodeKind = FieldKind | LayoutKind | DisplayKind

export interface FieldNode extends NodeBase {
  kind: FieldKind
  props?: JsonObject
  defaultValue?: JsonValue
  required?: boolean
  disabled?: boolean
  rules?: ValidationRule[]
  source?: DataSourceSpec
  reactions?: ReactionSpec[]
}

export interface LayoutRegion {
  id: string
  label?: string
  span?: number
  nodes: FormNode[]
}

export interface LayoutNode extends NodeBase {
  kind: LayoutKind
  props?: JsonObject
  regions: LayoutRegion[]
}

export interface DisplayNode extends NodeBase {
  kind: DisplayKind
  props?: JsonObject
}

export type FormNode = FieldNode | LayoutNode | DisplayNode

export type FormValues = Record<string, JsonValue>

/* ---------- 数据源与联动（联动执行由独立任务接入，此处仅协议） ---------- */

export interface DataSourceOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
  children?: DataSourceOption[]
  /** 迁移时保留的旧选项附加键，归 `legacy` 命名空间。 */
  extensions?: JsonObject
}

export interface DataSourceSpec {
  kind: 'static' | 'provider'
  options?: DataSourceOption[]
  providerId?: string
  params?: JsonObject
}

export type Condition =
  | { field: string; op: 'eq' | 'ne' | 'in' | 'empty'; value?: JsonValue }
  | { all: Condition[] }
  | { any: Condition[] }

export type ReactionAction =
  | { target: string; kind: 'setVisible' | 'setDisabled'; value: boolean }
  | { target: string; kind: 'setValue'; value: JsonValue }
  | { target: string; kind: 'reloadOptions'; providerId: string }

export interface ReactionSpec {
  watch: string[]
  when?: Condition
  actions: ReactionAction[]
}

/* ---------- 校验 ---------- */

export type ValidationType = 'string' | 'number' | 'boolean' | 'array' | 'object' | 'email' | 'url' | 'ip'
export type ValidationTrigger = 'change' | 'blur'

export interface ValidationRule {
  type?: ValidationType
  required?: boolean
  min?: number
  max?: number
  message?: string
  trigger?: ValidationTrigger[]
  validatorId?: string
}

export interface ValidationIssue {
  fieldId: string
  code: string
  message: string
}

export interface ValidationResult {
  valid: boolean
  issues: ValidationIssue[]
}

/* ---------- 诊断与迁移 ---------- */

export type SchemaIssueSeverity = 'error' | 'warning'

export interface SchemaIssue {
  /** JSON Pointer，如 `/nodes/0/id`。 */
  path: string
  code: string
  message: string
  severity: SchemaIssueSeverity
}

export type MigrationResult =
  | { ok: true; schema: FormSchema; warnings: SchemaIssue[] }
  | { ok: false; errors: SchemaIssue[]; warnings: SchemaIssue[] }

/* ---------- 值类型 ---------- */

export interface UploadedFile {
  name: string
  url: string
  id?: string
}

/* ---------- 注册元数据（框架无关部分） ---------- */

export type WidgetValueKind = 'string' | 'number' | 'boolean' | 'array' | 'object' | 'file' | 'none'

export interface WidgetTypeMeta {
  /** 稳定类型名，如 `input`、`business:department`。 */
  type: string
  /** 设计器面板显示名（缺省用 `type`）；i18n 由宿主经 `services.t` 覆盖。 */
  title?: string
  /** 设计态画布默认占位提示（生产渲染不生效）；仅输入型字段需要，i18n 同上。 */
  placeholder?: string
  kind: NodeKind
  category: string
  valueType: WidgetValueKind
  defaultValue?: () => JsonValue
  defaultNode?: () => Partial<FormNode>
  validateNode?: (node: FormNode) => SchemaIssue[]
}
