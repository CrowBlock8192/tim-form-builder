<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'
import { widthStyle } from '../width.js'

/**
 * 日期选择视图。协议值为毫秒时间戳（`number` / `number[]`），Arco 产出 Date，
 * 视图内完成双向转换；`format` 仅影响展示。range 模式值为 `[start, end]` 时间戳。
 */
const props = defineProps<{ node: FieldNode }>()

const { modelValue, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const range = computed(() => p.value.range === true)
const mode = computed(() => (p.value.mode as string | undefined) ?? 'date')
const showTime = computed(() => p.value.showTime === true)

const pickerValue = computed<unknown>({
  get: () => {
    const raw = modelValue.value
    if (range.value) {
      const list = Array.isArray(raw) ? raw : []
      return list.map((item) => (typeof item === 'number' ? new Date(item) : undefined))
    }
    return typeof raw === 'number' ? new Date(raw) : undefined
  },
  set: (value) => {
    if (!value || (Array.isArray(value) && value.length === 0)) {
      modelValue.value = undefined
      return
    }
    if (Array.isArray(value)) {
      modelValue.value = value.map((item) => (item instanceof Date ? item.getTime() : undefined))
      return
    }
    modelValue.value = value instanceof Date ? value.getTime() : undefined
  },
})
</script>

<template>
  <FieldFormItem :node="node">
    <a-range-picker
      v-if="range"
      v-model="pickerValue"
      class="w-full"
      :mode="mode"
      :show-time="showTime"
      :format="p.format as string | undefined"
      :placeholder="p.placeholder as string[] | undefined"
      :allow-clear="p.clearable === true"
      :readonly="p.readonly === true"
      :style="widthStyle(p.width)"
      :disabled="disabled"
    />
    <a-date-picker
      v-else-if="mode === 'date'"
      v-model="pickerValue"
      class="w-full"
      :show-time="showTime"
      :format="p.format as string | undefined"
      :placeholder="p.placeholder as string | undefined"
      :allow-clear="p.clearable === true"
      :readonly="p.readonly === true"
      :style="widthStyle(p.width)"
      :disabled="disabled"
    />
    <a-week-picker v-else-if="mode === 'week'" v-model="pickerValue" class="w-full" :format="p.format as string | undefined" :placeholder="p.placeholder as string | undefined" :allow-clear="p.clearable === true" :readonly="p.readonly === true" :style="widthStyle(p.width)" :disabled="disabled" />
    <a-month-picker v-else-if="mode === 'month'" v-model="pickerValue" class="w-full" :format="p.format as string | undefined" :placeholder="p.placeholder as string | undefined" :allow-clear="p.clearable === true" :readonly="p.readonly === true" :style="widthStyle(p.width)" :disabled="disabled" />
    <a-quarter-picker v-else-if="mode === 'quarter'" v-model="pickerValue" class="w-full" :format="p.format as string | undefined" :placeholder="p.placeholder as string | undefined" :allow-clear="p.clearable === true" :readonly="p.readonly === true" :style="widthStyle(p.width)" :disabled="disabled" />
    <a-year-picker v-else v-model="pickerValue" class="w-full" :format="p.format as string | undefined" :placeholder="p.placeholder as string | undefined" :allow-clear="p.clearable === true" :readonly="p.readonly === true" :style="widthStyle(p.width)" :disabled="disabled" />
  </FieldFormItem>
</template>
