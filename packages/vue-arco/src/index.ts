import { defineAdapter } from '@tim/form-builder-vue'

/** Arco 适配器解释的 `extensions` 命名空间。 */
export const ARCO_NAMESPACE = 'arco'

/**
 * Arco Design 适配器定义。
 * 当前为步骤 03 骨架：仅声明命名空间与元数据钩子，字段/布局/属性编辑视图在源码迁移阶段逐类注册。
 */
export const arcoAdapter = defineAdapter({
  name: ARCO_NAMESPACE,
  namespaces: [ARCO_NAMESPACE],
  views: {},
})
