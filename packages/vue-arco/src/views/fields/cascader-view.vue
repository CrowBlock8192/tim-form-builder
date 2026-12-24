<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim/form-builder-core'
import { useFieldValue, useFieldOptions } from '@tim/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { usePlaceholder } from '../placeholder.js'

/** 级联选择视图：树形选项来自数据源；`checkStrictly` 允许选中任意层级。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true)
const p = computed(() => props.node.props ?? {})
const { options, loading } = useFieldOptions(props.node.source)
const placeholder = usePlaceholder(() => props.node)
</script>

<template>
  <FieldFormItem :node="node">
    <a-cascader
      v-model="modelValue"
      class="fb-full"
      :options="options"
      :placeholder="placeholder"
      :multiple="p.multiple === true"
      :check-strictly="p.checkStrictly === true"
      :allow-clear="p.clearable === true"
      :loading="loading"
      :disabled="disabled"
    />
  </FieldFormItem>
</template>
