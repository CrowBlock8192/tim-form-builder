<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim/form-builder-core'
import { useFieldValue } from '@tim/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'

/** 标签输入框视图，值为 `string[]`。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true)
const p = computed(() => props.node.props ?? {})
</script>

<template>
  <FieldFormItem :node="node">
    <a-input-tag
      v-model="modelValue"
      :placeholder="p.placeholder as string | undefined"
      :max-tag-count="p.maxTagCount as number | undefined"
      :allow-clear="p.clearable === true"
      :readonly="p.readonly === true"
      :style="widthStyle(p.width)"
      :disabled="disabled"
    />
  </FieldFormItem>
</template>
