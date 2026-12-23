import type { SchemaIssue, WidgetTypeMeta } from '../schema/types.js'

/** 迁移问题码（规范 §5）。`legacy.unrecognized`、`legacy.ruleUnparsable`、`legacy.jsonUnparsable` 为错误级，其余为警告。 */
export const LegacyIssueCode = {
  Unrecognized: 'legacy.unrecognized',
  RuleUnparsable: 'legacy.ruleUnparsable',
  JsonUnparsable: 'legacy.jsonUnparsable',
  DefaultValueConflict: 'legacy.defaultValueConflict',
  DefaultValueUnparsed: 'legacy.defaultValueUnparsed',
  DefaultValueCoerced: 'legacy.defaultValueCoerced',
  LinkageUnsupported: 'legacy.linkageUnsupported',
  UnknownConfig: 'legacy.unknownConfig',
  RulePatternKept: 'legacy.rulePatternKept',
  RuleShapeUnsupported: 'legacy.ruleShapeUnsupported',
  SwitchValueDropped: 'legacy.switchValueDropped',
  SliderRangeUnsupported: 'legacy.sliderRangeUnsupported',
  AcceptMismatch: 'legacy.acceptMismatch',
  UploadRemoteUnsupported: 'legacy.uploadRemoteUnsupported',
  UploadHostConfigKept: 'legacy.uploadHostConfigKept',
} as const

export type Dict = Record<string, unknown>

export const isObj = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v)
export const isScalar = (v: unknown): v is string | number | boolean => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function isJsonValue(v: unknown): boolean {
  return v === null || isScalar(v) || (Array.isArray(v) && v.every(isJsonValue)) || (isObj(v) && Object.values(v).every(isJsonValue))
}

/** 迁移过程的共享状态：已见 ID、问题收集器与宿主扩展的类型注册表。 */
export interface MigrateState {
  seenIds: Map<string, string>
  errors: SchemaIssue[]
  warnings: SchemaIssue[]
  registry?: Record<string, WidgetTypeMeta>
}

export function pick(source: Dict, keys: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of keys) if (source[k] !== undefined) out[k] = source[k]
  return out
}

export const deepClone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
