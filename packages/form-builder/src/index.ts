/**
 * `@tim/form-builder` 默认组合入口：Vue 集成 + Arco 适配。
 * `FormDesigner` / `FormRenderer` 为 Arco 默认组合。
 */
export { FormDesigner, FormRenderer, arcoAdapter, ARCO_NAMESPACE, DATA_SOURCE_MODE_NAMESPACE } from '@tim/form-builder-vue-arco'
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
  DataSourceOption,
  ReactionSpec,
  UploadedFile,
  UploadItem,
  UploadContext,
  WidgetTypeMeta,
  FormServices,
  ValueChange,
  ValueChangeReason,
} from '@tim/form-builder-core'
export type { AdapterDefinition, ViewRegistry, NodeTypeViews } from '@tim/form-builder-vue'
export type { FormRendererProps, FormRendererEmits, FormRendererHandle } from '@tim/form-builder-vue-arco'
export type { FormDesignerProps, FormDesignerEmits, FormDesignerHandle, ImportSchemaResult } from '@tim/form-builder-vue-arco'
