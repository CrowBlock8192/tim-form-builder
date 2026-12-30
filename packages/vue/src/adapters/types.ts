import type { Component } from 'vue'
import type { MetaRegistry } from '@tim-form/form-builder-core'

/**
 * 视图适配接口：UI 适配包（如 vue-arco）向 Vue 集成层注册每种节点类型的视图实现。
 * Vue 集成层只依赖本接口，不反向导入任何 UI 库。
 */
export interface NodeTypeViews {
  /** 渲染器中的字段/布局/展示视图。 */
  renderer: Component
  /** 设计器画布中的视图；缺省复用 renderer。 */
  designer?: Component
  /** 设计器属性面板编辑器；展示/布局节点可为空。 */
  propsEditor?: Component
}

export interface ViewRegistry {
  /** type → views */
  views: Record<string, NodeTypeViews>
  /** 本适配器解释的 `extensions` 命名空间，结构校验据此放行。 */
  namespaces: string[]
}

export interface AdapterDefinition extends Partial<ViewRegistry> {
  /** 适配器名，用于诊断信息，如 `arco`。 */
  name: string
  /** 需要追加到协议注册表的元数据（自定义类型）。 */
  metas?: MetaRegistry
  /** 需要显式覆盖的内置类型。 */
  overwrite?: string[]
}

export function defineAdapter(def: AdapterDefinition): AdapterDefinition {
  return def
}
