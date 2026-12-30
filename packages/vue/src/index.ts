export type * from './adapters/types'
export { defineAdapter } from './adapters/types'
export { NodeView } from './renderer/NodeView'
export { useFormRenderer } from './renderer/useFormRenderer'
export { useUploadField, type UploadTaskItem } from './renderer/useUploadField'
export { rendererKey, useRendererContext, useFieldValue, useFieldOptions, type RendererContext, type FieldOptionsRuntime } from './renderer/context'
export { useReactions, type ReactionRuntime, type ReactionRuntimeOptions } from './renderer/useReactions'
export type { FormRendererProps, FormRendererEmits, FormRendererHandle } from './renderer/types'
export { useFormDesigner } from './designer/useFormDesigner'
export { findNodeById, hasNode, insertAfter, patchNode, removeNode, replaceList, collectIds } from './designer/ops'
// 设计器/适配器构建所需的核心协议函数（经本包转发，避免适配器直连多包）
export { validateSchema, builtinTypes, createNode, generateNodeId } from '@tim-form/form-builder-core'
export type { FormDesignerProps, FormDesignerEmits, FormDesignerHandle, ImportSchemaResult } from './designer/types'
export type {
  FormSchema,
  FormValues,
  FormNode,
  FieldNode,
  LayoutNode,
  DisplayNode,
  SchemaIssue,
  ValidationIssue,
  ValidationResult,
  ValidationRule,
  ValidationTrigger,
  DataSourceOption,
  JsonObject,
  JsonValue,
  WidgetTypeMeta,
  FormServices,
  UploadContext,
  UploadedFile,
  ValueChange,
  ValueChangeReason,
  UploadItem,
} from '@tim-form/form-builder-core'
