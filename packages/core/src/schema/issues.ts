import type { SchemaIssue, SchemaIssueSeverity } from './types.js'

/** 结构校验问题码。`error` 阻止保存与提交，`warning` 仅提示。 */
export const SchemaIssueCode = {
  VersionUnsupported: 'schema.version.unsupported',
  NodeDuplicateId: 'schema.node.duplicateId',
  NodeInvalidId: 'schema.node.invalidId',
  NodeUnknownType: 'schema.node.unknownType',
  NodeInvalid: 'schema.node.invalid',
  LayoutInvalidSpan: 'schema.layout.invalidSpan',
  LayoutSpanSum: 'layout.spanSum',
  LayoutTooDeep: 'schema.layout.tooDeep',
  RuleInvalid: 'schema.rule.invalid',
  ConfigInvalid: 'schema.config.invalid',
  ForbiddenContent: 'schema.forbiddenContent',
  ExtensionUnknownNamespace: 'schema.extension.unknownNamespace',
  CapabilityReactionsDisabled: 'capability.reactionsDisabled',
} as const

export type SchemaIssueCodeValue = (typeof SchemaIssueCode)[keyof typeof SchemaIssueCode]

/** 运行时校验问题码（`ValidationIssue.code`）。 */
export const ValidationCode = {
  Required: 'rule.required',
  Type: 'rule.type',
  Min: 'rule.min',
  Max: 'rule.max',
  Custom: 'rule.custom',
  UploadInProgress: 'upload.inProgress',
  UploadFailed: 'upload.failed',
  UploadRemoveFailed: 'upload.removeFailed',
  ValidatorMissing: 'validator.missing',
  UploadServiceMissing: 'service.upload.missing',
} as const

export function issue(
  severity: SchemaIssueSeverity,
  path: string,
  code: string,
  message: string,
): SchemaIssue {
  return { severity, path, code, message }
}

export const error = (path: string, code: string, message: string) => issue('error', path, code, message)
export const warning = (path: string, code: string, message: string) => issue('warning', path, code, message)

export function hasErrors(issues: SchemaIssue[]): boolean {
  return issues.some((i) => i.severity === 'error')
}
