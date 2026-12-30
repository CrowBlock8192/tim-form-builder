<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue, useFieldOptions } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'
import { usePlaceholder } from '../placeholder.js'

/** 下拉选择视图：静态选项 / provider 数据源；`multiple` 显式声明（迁移自旧 `limit > 1`）。 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const { options, loading } = useFieldOptions(props.node)
const placeholder = usePlaceholder(() => props.node)
</script>

<template>
  <FieldFormItem :node="node">
    <a-select
      v-model="modelValue"
      :placeholder="placeholder"
      :allow-create="p.allowCreate === true"
      :allow-search="p.allowSearch === true"
      :multiple="p.multiple === true"
      :allow-clear="p.clearable === true"
      :style="widthStyle(p.width)"
      :loading="loading"
      :disabled="disabled"
    >
      <a-option v-for="opt in options" :key="String(opt.value)" :value="opt.value">
        {{ opt.label }}
      </a-option>
    </a-select>
  </FieldFormItem>
</template>
