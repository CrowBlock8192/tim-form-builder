<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'

/** 开关视图，值为 `boolean`（或 `props.checkedValue` 自定义值）。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
</script>

<template>
  <FieldFormItem :node="node">
    <a-switch v-model="modelValue" :checked-value="p.checkedValue as string | number | boolean | undefined" :disabled="disabled" />
  </FieldFormItem>
</template>
