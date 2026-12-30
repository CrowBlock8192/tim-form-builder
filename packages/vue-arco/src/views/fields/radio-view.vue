<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue, useFieldOptions } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'

/** 单选框组视图。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const { options } = useFieldOptions(props.node)
</script>

<template>
  <FieldFormItem :node="node">
    <a-radio-group v-model="modelValue" :direction="p.direction as 'horizontal' | 'vertical' | undefined" :disabled="disabled">
      <a-radio v-for="opt in options" :key="String(opt.value)" :value="opt.value">
        {{ opt.label }}
      </a-radio>
    </a-radio-group>
  </FieldFormItem>
</template>
