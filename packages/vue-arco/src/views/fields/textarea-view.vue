<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'
import { usePlaceholder } from '../placeholder.js'

/** 文本域视图：默认 2–5 行，可经 props 覆盖。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const placeholder = usePlaceholder(() => props.node)
const autoSize = computed(() => ({
  minRows: (p.value.minRows as number | undefined) ?? 2,
  maxRows: (p.value.maxRows as number | undefined) ?? 5,
}))
</script>

<template>
  <FieldFormItem :node="node">
    <a-textarea
      v-model="modelValue"
      :placeholder="placeholder"
      :max-length="p.maxLength as number | undefined"
      :auto-size="autoSize"
      :allow-clear="p.clearable === true"
      :readonly="p.readonly === true"
      :show-word-limit="p.showWordLimit === true"
      :style="widthStyle(p.width)"
      :disabled="disabled"
    />
  </FieldFormItem>
</template>
