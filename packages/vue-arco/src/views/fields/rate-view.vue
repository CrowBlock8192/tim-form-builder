<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'

/** 评分视图，值为 `number`。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
</script>

<template>
  <FieldFormItem :node="node">
    <a-rate v-model="modelValue" :count="p.count as number | undefined" :allow-half="p.allowHalf === true" :readonly="p.readonly === true" :disabled="disabled" />
  </FieldFormItem>
</template>
