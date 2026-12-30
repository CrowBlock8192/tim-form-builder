<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'
import { usePlaceholder } from '../placeholder.js'

/** 输入框视图。`prefix`/`suffix` 经迁移进入 `extensions.arco.prepend/append` 插槽。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const arcoExt = computed(() => (props.node.extensions?.['arco'] ?? {}) as Record<string, unknown>)
const placeholder = usePlaceholder(() => props.node)
</script>

<template>
  <FieldFormItem :node="node">
    <a-input
      v-model="modelValue"
      :placeholder="placeholder"
      :max-length="p.maxLength as number | undefined"
      :allow-clear="p.clearable === true"
      :readonly="p.readonly === true"
      :show-word-limit="p.showWordLimit === true"
      :style="widthStyle(p.width)"
      :disabled="disabled"
    >
      <template v-if="arcoExt.prepend" #prepend>{{ arcoExt.prepend }}</template>
      <template v-if="arcoExt.append" #append>{{ arcoExt.append }}</template>
    </a-input>
  </FieldFormItem>
</template>
