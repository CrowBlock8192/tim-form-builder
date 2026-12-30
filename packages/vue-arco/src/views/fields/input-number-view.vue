<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'
import { usePlaceholder } from '../placeholder.js'

/** 数字输入框视图；有 suffix 时隐藏步进按钮（沿用旧行为）。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const placeholder = usePlaceholder(() => props.node)
</script>

<template>
  <FieldFormItem :node="node">
    <a-input-number
      v-model="modelValue"
      :min="p.min as number | undefined"
      :max="p.max as number | undefined"
      :step="p.step as number | undefined"
      :precision="p.precision as number | undefined"
      :placeholder="placeholder"
      :suffix="p.suffix as string | undefined"
      :hide-button="p.suffix !== undefined"
      :allow-clear="p.clearable === true"
      :readonly="p.readonly === true"
      :style="widthStyle(p.width)"
      :disabled="disabled"
    />
  </FieldFormItem>
</template>
