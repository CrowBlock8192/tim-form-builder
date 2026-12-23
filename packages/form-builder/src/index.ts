/**
 * `@tim/form-builder` 默认组合入口：Vue 集成 + Arco 适配。
 * 当前为步骤 03 骨架：FormDesigner / FormRenderer 组件在 Vue 集成层实现后在此导出。
 */
export { arcoAdapter, ARCO_NAMESPACE } from '@tim/form-builder-vue-arco'
export { defineAdapter } from '@tim/form-builder-vue'
export {
  validateSchema,
  createRegistry,
  createNode,
  generateNodeId,
  cloneNodeWithNewIds,
  collectFields,
  walkNodes,
  builtinTypes,
  SchemaIssueCode,
  ValidationCode,
  SCHEMA_VERSION,
} from '@tim/form-builder-core'
export type {
  FormSchema,
  FormValues,
  FormNode,
  FieldNode,
  LayoutNode,
  DisplayNode,
  FormConfig,
  SchemaIssue,
  ValidationIssue,
  ValidationResult,
  ValidationRule,
  DataSourceSpec,
  UploadedFile,
  WidgetTypeMeta,
} from '@tim/form-builder-core'
export type { AdapterDefinition, ViewRegistry, NodeTypeViews } from '@tim/form-builder-vue'
