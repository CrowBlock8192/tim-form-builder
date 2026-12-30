<script setup lang="ts">
import { computed } from 'vue'
import type { DataSourceOption, FieldNode, FormNode, JsonObject, JsonValue } from '@tim-form/form-builder-vue'

/**
 * 字段默认值编辑器（node.defaultValue，控件按字段值类型分发）。
 * 独立成组件以便各类型面板按旧版顺序放置默认值行；switch 节点行套横排样式。
 */
const props = defineProps<{
  node: FieldNode
  patch: (partial: Partial<FormNode>) => void
}>()

const p = computed(() => (props.node.props ?? {}) as JsonObject)

// 可选项为接口数据（extensions.dataSourceMode，见 OptionsList）时无选项列表可选，默认值退化为输入框
const remoteMode = computed(() => (props.node.extensions as Record<string, unknown> | undefined)?.dataSourceMode === 'remote')

const sourceOptions = computed<DataSourceOption[]>(() => {
  const source = props.node.source
  return source?.kind === 'static' ? (source.options ?? []) : []
})

const defaultValue = computed(() => props.node.defaultValue)

function setDefault(value: unknown): void {
  props.patch({ defaultValue: value === '' || value === undefined ? undefined : (value as JsonValue) })
}

const toDate = (v: unknown): Date | undefined => (typeof v === 'number' ? new Date(v) : undefined)

// 日期默认值为毫秒时间戳（range 为 [start, end]），与渲染视图同一套转换约定
const defaultPicker = computed({
  get: () => {
    const raw = props.node.defaultValue
    if (p.value.range === true) return Array.isArray(raw) ? raw.map(toDate) : undefined
    return toDate(raw)
  },
  set: (v: unknown) => {
    if (!v) return setDefault(undefined)
    if (Array.isArray(v)) setDefault(v.map((d) => (d instanceof Date ? d.getTime() : undefined)))
    else if (v instanceof Date) setDefault(v.getTime())
  },
})
</script>

<template>
  <a-form-item label="默认值" :class="node.type === 'switch' ? 'fb-switch-row' : undefined" :label-col-style="node.type === 'switch' ? { margin: 0 } : undefined">
    <a-input v-if="['input', 'textarea'].includes(node.type)" size="small"
      placeholder="留空则无初始值" :model-value="typeof defaultValue === 'string' ? defaultValue : undefined" allow-clear @update:model-value="(v: string) => setDefault(v)" />
    <a-input-number v-else-if="['input-number', 'rate', 'slider'].includes(node.type)" size="small"
      placeholder="留空则无初始值" :model-value="typeof defaultValue === 'number' ? defaultValue : undefined" @update:model-value="(v: unknown) => setDefault(v)" />
    <a-switch v-else-if="node.type === 'switch'" size="small" :model-value="defaultValue === true" @change="(v: boolean | undefined) => setDefault(v)" />
    <a-input-tag v-else-if="node.type === 'input-tag'" size="small"
      placeholder="回车添加标签，留空则无初始值" :model-value="Array.isArray(defaultValue) ? (defaultValue as string[]) : []" :allow-clear="true" @update:model-value="(v: unknown) => setDefault(v)" />
    <a-input v-if="['select', 'radio', 'checkbox'].includes(node.type) && remoteMode" size="small"
      placeholder="留空则无初始值" :model-value="typeof defaultValue === 'string' ? defaultValue : undefined" allow-clear @update:model-value="(v: string) => setDefault(v)" />
    <a-select v-else-if="['select', 'radio', 'checkbox'].includes(node.type)" size="small"
      :model-value="defaultValue"
      placeholder="留空则无初始值"
      :multiple="node.type === 'checkbox' || p.multiple === true"
      :allow-clear="true"
      @change="(v: unknown) => setDefault(v)"
    >
      <a-option v-for="opt in sourceOptions" :key="String(opt.value)" :label="opt.label" :value="opt.value" />
    </a-select>
    <a-cascader v-else-if="node.type === 'cascader'" size="small" :model-value="defaultValue" :options="sourceOptions" placeholder="留空则无初始值" :multiple="p.multiple === true" :check-strictly="p.checkStrictly === true" :allow-clear="true" @change="(v: unknown) => setDefault(v)" />
    <a-range-picker v-else-if="node.type === 'date-picker' && p.range === true" size="small"
      placeholder="留空则无初始值" v-model="defaultPicker" />
    <a-date-picker v-else-if="node.type === 'date-picker'" size="small"
      placeholder="留空则无初始值" v-model="defaultPicker" />
  </a-form-item>
</template>
