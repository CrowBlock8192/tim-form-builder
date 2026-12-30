import { inject, type InjectionKey, type Ref } from 'vue'
import type { FormNode, FormSchema } from '@tim-form/form-builder-vue'

/** 设计器画布上下文：由 `FormDesigner` 提供，画布内组件通过它执行受控操作。 */
export interface DesignerCanvasContext {
  /** 当前选中节点 id。 */
  selectedId: Ref<string | null>
  select(id: string | null): void
  copyNode(id: string): void
  removeNode(id: string): void
  /** 拖放三原语：插入（面板拖入/跨列表移入）、按 id 移除（移出列表）、列表内排序。 */
  insertIntoList(listId: string, node: FormNode, index: number): void
  removeFromList(listId: string, id: string): void
  moveInList(listId: string, oldIndex: number, newIndex: number): void
  /** 修改单个节点（浅合并 patch）。 */
  patchNode(id: string, patch: Partial<FormNode>): void
  /** 修改表单级配置（layout / size / labelAlign）。 */
  updateFormConfig(patch: Partial<FormSchema['form']>): void
  readonly: Ref<boolean>
}

export const designerCanvasKey: InjectionKey<DesignerCanvasContext> = Symbol('fb-designer-canvas')

export function useDesignerCanvas(): DesignerCanvasContext {
  const ctx = inject(designerCanvasKey)
  if (!ctx) throw new Error('[form-builder] 设计器画布组件必须在 FormDesigner 内使用')
  return ctx
}
