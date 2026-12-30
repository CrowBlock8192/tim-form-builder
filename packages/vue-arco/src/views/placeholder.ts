import { computed, type ComputedRef } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useRendererContext } from '@tim-form/form-builder-vue'

/**
 * 字段占位提示解析：`props.placeholder` 已配置时优先；
 * 未配置且处于设计画布时回落类型元数据的 `placeholder`（生产渲染未配置即无占位提示）。
 */
export function usePlaceholder(node: () => FieldNode): ComputedRef<string | undefined> {
  const ctx = useRendererContext()
  return computed(() => {
    const configured = node().props?.['placeholder']
    if (typeof configured === 'string' && configured !== '') return configured
    return ctx.designing === true ? ctx.metas[node().type]?.placeholder : undefined
  })
}
