import type { FieldNode, FormNode, FormValues, JsonValue, ValidationIssue, ValidationRule, ValidationTrigger } from '../schema/types.js'
import { ValidationCode } from '../schema/issues.js'
import type { FormServices } from '../services.js'

/**
 * 运行时值校验（协议语义，框架无关）。规范：docs/dev/reference/form-builder-schema-spec.md §5。
 * - `required` 生成隐含必填规则并排在最前，显式 `rules` 追加其后（合并不替换）。
 * - 隐藏字段跳过；`undefined`/`null`/`''`/`[]` 视为空，`false`/`0` 视为有值。
 * - 仅当 `services.validators` 中的校验器抛出异常时向外抛出（Error 携带 `fieldId`）。
 */

const EMAIL_RE = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/
const URL_RE = /^https?:\/\/[^\s]+$/
const IP_RE = /^(\d{1,3}\.){3}\d{1,3}$/

const TYPE_LABELS: Record<string, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔值',
  array: '数组',
  object: '对象',
  email: '邮箱',
  url: 'URL',
  ip: 'IP 地址',
}

export interface ValidateValuesOptions {
  /** `services.validators`；`validatorId` 未注册报 `validator.missing`。 */
  validators?: FormServices['validators']
  /** 按触发时机过滤规则：仅执行 `trigger` 含该时机或未声明 trigger（缺省）的规则。提交校验不传即执行全部。 */
  trigger?: ValidationTrigger
}

interface RuleFailure {
  code: string
  message: string
}

function isEmptyValue(value: JsonValue | undefined): boolean {
  return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

/** 显式 `rules` 与 `required` 的合并结果；属性面板与渲染器共用。显式 required 规则存在时不重复生成隐含规则。 */
export function resolveEffectiveRules(node: FieldNode): ValidationRule[] {
  const rules: ValidationRule[] = []
  const hasExplicitRequired = node.rules?.some((rule) => rule.required === true) === true
  if (node.required && !hasExplicitRequired) rules.push({ required: true, message: `${node.label ?? node.type}为必填项！` })
  if (node.rules?.length) rules.push(...node.rules)
  return rules
}

function checkType(rule: ValidationRule, value: JsonValue): RuleFailure | undefined {
  const expect = rule.type
  if (!expect) return undefined
  const fail = (message: string): RuleFailure => ({ code: ValidationCode.Type, message: message ?? rule.message ?? '' })
  switch (expect) {
    case 'string':
    case 'email':
    case 'url':
    case 'ip': {
      if (typeof value !== 'string') return fail(`值类型必须为${TYPE_LABELS[expect] ?? expect}`)
      if (expect === 'email' && !EMAIL_RE.test(value)) return fail('邮箱格式不正确')
      if (expect === 'url' && !URL_RE.test(value)) return fail('URL 格式不正确')
      if (expect === 'ip' && !IP_RE.test(value)) return fail('IP 格式不正确')
      return undefined
    }
    case 'number':
      return typeof value !== 'number' || Number.isNaN(value) ? fail('值类型必须为数字') : undefined
    case 'boolean':
      return typeof value !== 'boolean' ? fail('值类型必须为布尔值') : undefined
    case 'array':
      return Array.isArray(value) ? undefined : fail('值类型必须为数组')
    case 'object':
      return typeof value === 'object' && !Array.isArray(value) ? undefined : fail('值类型必须为对象')
    default:
      return undefined
  }
}

function checkRange(rule: ValidationRule, value: JsonValue): RuleFailure | undefined {
  const { min, max } = rule
  if (min === undefined && max === undefined) return undefined
  if (typeof value === 'number') {
    if (min !== undefined && value < min) return { code: ValidationCode.Min, message: `不能小于 ${min}` }
    if (max !== undefined && value > max) return { code: ValidationCode.Max, message: `不能大于 ${max}` }
    return undefined
  }
  if (typeof value === 'string' || Array.isArray(value)) {
    const size = value.length
    if (min !== undefined && size < min) return { code: ValidationCode.Min, message: `长度不能少于 ${min}` }
    if (max !== undefined && size > max) return { code: ValidationCode.Max, message: `长度不能超过 ${max}` }
  }
  return undefined
}

function checkRule(rule: ValidationRule, node: FieldNode, value: JsonValue | undefined, values: FormValues, options: ValidateValuesOptions): RuleFailure | undefined | Promise<RuleFailure | undefined> {
  if (rule.required) {
    return isEmptyValue(value) ? { code: ValidationCode.Required, message: rule.message ?? `${node.label ?? node.type}为必填项！` } : undefined
  }
  if (rule.validatorId !== undefined) {
    const fn = options.validators?.[rule.validatorId]
    if (typeof fn !== 'function') {
      return { code: ValidationCode.ValidatorMissing, message: `校验器 "${rule.validatorId}" 未注册` }
    }
    return Promise.resolve()
      .then(() => fn(value, values))
      .then((message) => (typeof message === 'string' && message ? { code: ValidationCode.Custom, message } : undefined))
      .catch((err: unknown) => {
        throw err instanceof Error ? attachFieldId(err, node.id) : attachFieldId(new Error(String(err)), node.id)
      })
  }
  if (value === undefined || value === null) return undefined
  return checkType(rule, value) ?? checkRange(rule, value)
}

function attachFieldId(err: Error, fieldId: string): Error {
  ;(err as Error & { fieldId?: string }).fieldId = fieldId
  return err
}

/** 校验单个字段；返回问题列表（空数组 = 通过）。自定义校验器抛错时向外抛出并附带 `fieldId`。
 *  传入 `options.trigger` 时仅执行命中该时机的规则（规则未声明 trigger 视为缺省时机，任意时机均命中）。 */
export async function validateFieldValue(
  node: FieldNode,
  values: FormValues,
  options: ValidateValuesOptions = {},
): Promise<ValidationIssue[]> {
  if (node.hidden) return []
  const value = values[node.id]
  const rules = resolveEffectiveRules(node).filter((rule) => !options.trigger || !rule.trigger?.length || rule.trigger.includes(options.trigger))
  const failures = await Promise.all(rules.map((rule) => checkRule(rule, node, value, values, options)))
  return failures
    .filter((f): f is RuleFailure => f !== undefined)
    .map((f) => ({ fieldId: node.id, code: f.code, message: f.message || ruleMessage(f.code, node) }))
}

function ruleMessage(code: string, node: FieldNode): string {
  return `${node.label ?? node.type}校验未通过（${code}）`
}

/** 校验全部字段（深度优先，与文档顺序一致），返回扁平问题列表。 */
export async function validateValues(nodes: FormNode[], values: FormValues, options: ValidateValuesOptions = {}): Promise<ValidationIssue[]> {
  const fields = nodes.filter((n): n is FieldNode => n.kind === 'field' && !n.hidden)
  const results = await Promise.all(fields.map((n) => validateFieldValue(n, values, options)))
  return results.flat()
}
