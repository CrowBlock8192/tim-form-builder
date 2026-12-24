<script setup lang="ts">
import { NodeView, useFormRenderer, type FormRendererEmits, type FormRendererHandle, type FormRendererProps } from '@tim/form-builder-vue'
import { arcoAdapter } from '../adapter.js'

/**
 * `FormRenderer`（Arco 默认组合）：表单容器 + 值/校验运行时 + 适配器视图。
 * 组件实例方法见 `FormRendererHandle`。
 */
const props = defineProps<FormRendererProps>()
const emit = defineEmits<FormRendererEmits>()

const { handle, values } = useFormRenderer(props, emit, arcoAdapter)

defineExpose<FormRendererHandle>(handle)
</script>

<template>
  <a-form
    class="fb-renderer"
    :model="values"
    :layout="schema.form.layout"
    :size="schema.form.size"
    :label-align="schema.form.labelAlign"
    :disabled="disabled"
  >
    <NodeView v-for="node in schema.nodes" :key="node.id" :node="node" />
  </a-form>
</template>
