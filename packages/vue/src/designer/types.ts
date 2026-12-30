import type { FormSchema, SchemaIssue } from '@tim-form/form-builder-core'

/** 设计器 Props。契约：docs/dev/reference/form-builder-api-contract.md §1。 */
export interface FormDesignerProps {
  /** 必填；设计器绝不修改该对象，全部变更经 `update:schema` 发出新快照。 */
  schema: FormSchema
  readonly?: boolean
}

export interface FormDesignerEmits {
  (e: 'update:schema', next: FormSchema): void
  (e: 'select', id: string | null): void
  (e: 'issues-change', issues: SchemaIssue[]): void
}

export interface ImportSchemaResult {
  ok: boolean
  issues: SchemaIssue[]
}

/** 组件实例方法。撤销/重做由视图层基于快照实现，容量 50。 */
export interface FormDesignerHandle {
  getSchema(): FormSchema
  validateSchema(): SchemaIssue[]
  importSchema(raw: string): ImportSchemaResult
  undo(): void
  redo(): void
}
