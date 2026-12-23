import type { DataSourceOption, JsonObject, JsonValue, ValidationRule, ValidationTrigger } from '../schema/types.js'
import { SchemaIssueCode, error, warning } from '../schema/issues.js'
import { LegacyIssueCode, isObj, isScalar, isJsonValue, type Dict, type MigrateState } from './codes.js'

const TRIGGERS: ValidationTrigger[] = ['change', 'blur']

export interface RulesResult {
  required?: boolean
  rules?: ValidationRule[]
}

/**
 * 旧 `config.rules` → `rules[]`，并把 `required` 提升到节点级（含旧版独立的 `config.required` 开关）。
 * 字符串按 JSON 解析；空对象（上传默认值）静默丢弃；非数组保留到 `extensions.legacy.rules`。
 */
export function mapRules(raw: unknown, requiredSwitch: unknown, nodeTrigger: unknown, label: string, path: string, legacy: Dict, s: MigrateState): RulesResult {
  let required = requiredSwitch === true
  const rules: ValidationRule[] = []
  /** 节点级 trigger 含 blur 时，隐含的必填校验也要在 blur 触发，补一条带 trigger 的 required 规则。 */
  const finish = (): RulesResult => {
    const trigger = mapTrigger(nodeTrigger)
    if (required && trigger && !rules.some((r) => r.required)) rules.push({ required: true, trigger })
    return { required: required || undefined, rules: rules.length ? rules : undefined }
  }
  if (raw === undefined || raw === null) return finish()
  let list: unknown = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      s.errors.push(error(`${path}/rules`, LegacyIssueCode.RuleUnparsable, `rules 不是合法 JSON：${raw.slice(0, 40)}`))
      return finish()
    }
  }
  if (isObj(list) && Object.keys(list).length === 0) return finish()
  if (!Array.isArray(list)) {
    legacy.rules = list as JsonValue
    s.warnings.push(warning(`${path}/rules`, LegacyIssueCode.RuleShapeUnsupported, 'rules 解析结果既非数组也非空对象，已保留到 extensions.legacy.rules'))
    return finish()
  }

  list.forEach((item, i) => {
    if (!isObj(item)) {
      s.errors.push(error(`${path}/rules/${i}`, SchemaIssueCode.RuleInvalid, '规则必须是对象'))
      return
    }
    if (item.required === true) required = true
    // 纯 `{ required: true }` 已由节点级 required 表达；带 message / trigger / 其他约束的规则保留
    if (Object.keys(item).every((k) => k === 'required')) return
    const rule: Dict = {}
    for (const k of ['type', 'required', 'min', 'max']) if (item[k] !== undefined) rule[k] = item[k]
    if (item.length !== undefined) rule.max = item.length
    if (item.pattern !== undefined) {
      legacy.rule = { ...(isObj(legacy.rule) ? legacy.rule : {}), pattern: item.pattern as JsonValue }
      s.warnings.push(warning(`${path}/rules/${i}/pattern`, LegacyIssueCode.RulePatternKept, '正则规则无通用表达，已保留到 extensions.legacy.rule'))
    }
    // 无通用约束（如仅 pattern）时不生成空规则
    if (!Object.keys(rule).length) return
    if (typeof item.message === 'string') rule.message = item.message.replace(/\$\{\s*label\s*\}/g, label)
    const trigger = mapTrigger(item.trigger ?? nodeTrigger)
    if (trigger) rule.trigger = trigger
    rules.push(rule as unknown as ValidationRule)
  })
  return finish()
}

/**
 * 旧 trigger（字符串或数组，可能含 input/focus 等无通用表达的值）→ 新 trigger 数组。
 * 无有效值或等于缺省 `['change']` 时返回 undefined（省略）。
 */
function mapTrigger(raw: unknown): ValidationTrigger[] | undefined {
  const list = (Array.isArray(raw) ? raw : [raw]).filter((t): t is ValidationTrigger => TRIGGERS.includes(t as ValidationTrigger))
  const unique = [...new Set(list)]
  return unique.length && !(unique.length === 1 && unique[0] === 'change') ? unique : undefined
}

/** 旧 `data.static` → `DataSourceSpec.options`，支持树形；未识别的选项键进 `extensions.legacy`。 */
export function mapOptions(list: unknown): DataSourceOption[] {
  if (!Array.isArray(list)) return []
  return list.map((o) => {
    if (!isObj(o)) return { label: String(o), value: String(o) }
    const opt: Dict = { label: typeof o.label === 'string' ? o.label : String(o.label ?? '') }
    opt.value = isScalar(o.value) ? o.value : String(o.value ?? '')
    if (o.disabled === true) opt.disabled = true
    if (Array.isArray(o.children) && o.children.length) opt.children = mapOptions(o.children)
    const extra = Object.keys(o).filter((k) => !['label', 'value', 'disabled', 'children'].includes(k))
    if (extra.length) opt.extensions = { legacy: pickLegacy(o, extra) }
    return opt as unknown as DataSourceOption
  })
}

function pickLegacy(source: Dict, keys: string[]): JsonObject {
  const out: JsonObject = {}
  for (const k of keys) if (isJsonValue(source[k])) out[k] = source[k] as JsonValue
  return out
}

/**
 * 默认值归位与规范化：config 优先于节点顶层；日期转毫秒时间戳；多值控件非数组转数组。
 */
export function mapDefaultValue(top: unknown, cfg: unknown, type: string, rangeMode: boolean, path: string, s: MigrateState): JsonValue | undefined {
  let v: unknown
  if (cfg !== undefined && top !== undefined) {
    if (JSON.stringify(cfg) !== JSON.stringify(top)) {
      s.warnings.push(warning(`${path}/defaultValue`, LegacyIssueCode.DefaultValueConflict, '节点顶层与 config.defaultValue 同时存在且不一致，已采用 config 中的值'))
    }
    v = cfg
  } else v = cfg !== undefined ? cfg : top

  if (type === 'switch' && v === undefined) return undefined
  if (v === undefined) return undefined

  if (type === 'date-picker') {
    if (v === '' || (Array.isArray(v) && v.length === 0)) return undefined
    const toTs = (x: unknown): number | undefined => {
      if (typeof x === 'number' && Number.isFinite(x)) return x
      if (typeof x === 'string' && x !== '') {
        const t = Date.parse(x)
        return Number.isNaN(t) ? undefined : t
      }
      return undefined
    }
    const items = rangeMode ? (Array.isArray(v) ? v : [v]) : [v]
    const out = items.map(toTs)
    if (out.some((x) => x === undefined)) {
      s.warnings.push(warning(`${path}/defaultValue`, LegacyIssueCode.DefaultValueUnparsed, '日期默认值无法解析为时间戳，已省略'))
      return undefined
    }
    return rangeMode ? (out as JsonValue) : (out[0] as JsonValue)
  }
  if ((type === 'checkbox' || type === 'input-tag') && !Array.isArray(v)) {
    s.warnings.push(warning(`${path}/defaultValue`, LegacyIssueCode.DefaultValueCoerced, `${type} 的默认值不是数组，已转为数组`))
    return [v as JsonValue]
  }
  if (!isJsonValue(v)) {
    s.warnings.push(warning(`${path}/defaultValue`, LegacyIssueCode.DefaultValueUnparsed, '默认值不是可 JSON 序列化的值，已省略'))
    return undefined
  }
  return v as JsonValue
}
