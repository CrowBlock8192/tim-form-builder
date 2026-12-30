import { computed, defineComponent, h, type PropType } from 'vue'
import type { FormNode } from '@tim-form/form-builder-core'
import { useRendererContext } from './context.js'

/**
 * 节点分发：按类型查适配器视图并渲染。隐藏字段不渲染（值保留、校验跳过），
 * 未知类型不渲染（结构校验已报 `schema.node.unknownType`）。
 * 以渲染函数实现，保持本包无 SFC（声明产物不依赖 vue 语言工具）。
 */
export const NodeView = defineComponent({
  name: 'FbNodeView',
  props: {
    node: { type: Object as PropType<FormNode>, required: true },
  },
  setup(props) {
    const ctx = useRendererContext()
    const view = computed(() => ctx.views[props.node.type]?.renderer)
    return () => {
      const renderer = view.value
      const node = props.node
      if (!renderer) return null
      // 静态隐藏与联动隐藏（reactionHidden）都不渲染；值保留、校验跳过
      if (!ctx.showHidden && (('hidden' in node && node.hidden === true) || ctx.reactionHidden.value.has(node.id))) return null
      return h('div', { class: 'fb-node' }, [h(renderer, { node })])
    }
  },
})
