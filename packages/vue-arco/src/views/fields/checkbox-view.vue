<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue, useFieldOptions } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'

/** 多选框组视图，值为 `string[]`。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const { options } = useFieldOptions(props.node)
</script>

<template>
  <FieldFormItem :node="node">
    <a-checkbox-group v-model="modelValue" :direction="p.direction as 'horizontal' | 'vertical' | undefined" :style="widthStyle(p.width)" :disabled="disabled">
      <a-checkbox v-for="opt in options" :key="String(opt.value)" :value="opt.value">
        {{ opt.label }}
      </a-checkbox>
    </a-checkbox-group>
  </FieldFormItem>
</template>
