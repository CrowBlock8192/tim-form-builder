<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'
import { usePlaceholder } from '../placeholder.js'

/** 标签输入框视图，值为 `string[]`。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const placeholder = usePlaceholder(() => props.node)
</script>

<template>
  <FieldFormItem :node="node">
    <a-input-tag
      v-model="modelValue"
      :placeholder="placeholder"
      :max-tag-count="p.maxTagCount as number | undefined"
      :allow-clear="p.clearable === true"
      :readonly="p.readonly === true"
      :style="widthStyle(p.width)"
      :disabled="disabled"
    />
  </FieldFormItem>
</template>
