import type { FormSchema, FormServices, FormValues, ValidationIssue, ValidationResult, ValueChange } from '@tim-form/form-builder-core'

/** 渲染器 Props。契约：docs/dev/reference/form-builder-api-contract.md §2。 */
export interface FormRendererProps {
  schema: FormSchema
  /** 提供 → 受控模式；缺失 → 非受控（内部管理）。挂载时确定，运行中切换触发警告并重新初始化。 */
  modelValue?: FormValues
  /** 非受控初始化值。 */
  defaultValues?: FormValues
  disabled?: boolean
  services?: FormServices
}

export interface FormRendererEmits {
  (e: 'update:modelValue', values: FormValues): void
  (e: 'change', change: ValueChange): void
  (e: 'uploading-change', uploading: boolean): void
  (e: 'issues-change', issues: ValidationIssue[]): void
}

/** 组件实例方法。`validate()` 永不因校验不通过 reject。 */
export interface FormRendererHandle {
  getSchema(): FormSchema
  getValues(): FormValues
  setFieldValues(patch: FormValues, reason?: ValueChange['reason']): void
  validate(fieldIds?: string[]): Promise<ValidationResult>
  reset(): void
  isUploading(): boolean
  scrollToIssue(issue: ValidationIssue): void
}
