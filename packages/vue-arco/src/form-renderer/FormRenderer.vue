<script setup lang="ts">
import { computed } from 'vue'
import { NodeView, useFormRenderer, type FormRendererEmits, type FormRendererHandle, type FormRendererProps } from '@tim-form/form-builder-vue'
import { arcoAdapter } from '../adapter.js'

/**
 * `FormRenderer`（Arco 默认组合）：表单容器 + 值/校验运行时 + 适配器视图。
 * 组件实例方法见 `FormRendererHandle`。
 */
const props = defineProps<FormRendererProps>()
const emit = defineEmits<FormRendererEmits>()

const { handle, values } = useFormRenderer(props, emit, arcoAdapter)

// labelSpan/wrapperSpan 由迁移器归入 form.extensions.arco（UI 专有配置命名空间）
const arcoForm = computed(() => (props.schema.form.extensions?.['arco'] ?? {}) as Record<string, unknown>)
const labelColProps = computed(() => (typeof arcoForm.value.labelSpan === 'number' ? { span: arcoForm.value.labelSpan, offset: 0 } : undefined))
const wrapperColProps = computed(() => (typeof arcoForm.value.wrapperSpan === 'number' ? { span: arcoForm.value.wrapperSpan, offset: 0 } : undefined))

defineExpose<FormRendererHandle>(handle)
</script>

<template>
  <a-form
    class="fb-renderer"
    :model="values"
    :layout="schema.form.layout"
    :size="schema.form.size"
    :label-align="schema.form.labelAlign"
    :label-col-props="labelColProps"
    :wrapper-col-props="wrapperColProps"
    :disabled="disabled"
  >
    <NodeView v-for="node in schema.nodes" :key="node.id" :node="node" />
  </a-form>
</template>
