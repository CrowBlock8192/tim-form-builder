<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'

/** 滑块视图；range 模式首发不支持（迁移时已告警）。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
</script>

<template>
  <FieldFormItem :node="node">
    <a-slider
      v-model="modelValue"
      :min="p.min as number | undefined"
      :max="p.max as number | undefined"
      :step="p.step as number | undefined"
      :show-steps="p.showSteps === true"
      :marks="p.marks as Record<string, string> | undefined"
      :style="widthStyle(p.width)"
      :disabled="disabled"
    />
  </FieldFormItem>
</template>
