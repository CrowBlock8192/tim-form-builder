<script setup lang="ts">
import { computed } from 'vue'
import { resolveEffectiveRules, type FieldNode } from '@tim/form-builder-core'
import { useFieldValue } from '@tim/form-builder-vue'

/**
 * 字段视图的公共 `a-form-item` 包装：标签、必填星号、tooltip 与核心校验的错误展示。
 * 校验由渲染器（核心语义）执行，这里只负责展示。
 */
const props = defineProps<{ node: FieldNode }>()

const { issues, designing, metas, validateOnBlur } = useFieldValue(props.node.id)
const required = computed(() => resolveEffectiveRules(props.node).some((rule) => rule.required === true))
const firstIssue = computed(() => issues.value[0])
/** Arco a-form-item 无 error prop（消息来自其内部校验体系），核心校验的问题文案自绘展示。 */
const errorMessage = computed(() => firstIssue.value?.message ?? '')
/** 失焦触发校验；控件内部焦点移动（如点击清除按钮）不触发。 */
const onFocusout = (e: FocusEvent) => {
  if (!validateOnBlur) return
  const current = e.currentTarget
  const to = e.relatedTarget
  if (current instanceof HTMLElement && to instanceof Node && current.contains(to)) return
  validateOnBlur(props.node.id)
}
/** 设计画布 label 缺省时回落类型显示名（旧版渲染时兜底）；生产保持「无标签不显示」。 */
const label = computed(() => {
  if (props.node.hideLabel) return undefined
  if (props.node.label) return props.node.label
  return designing === true ? metas[props.node.type]?.title : undefined
})
</script>

<template>
  <a-form-item
    class="fb-form-item"
    :field="node.id"
    :data-fb-field="node.id"
    :label="label"
    :hide-label="node.hideLabel"
    :tooltip="node.tooltip"
    :required="required"
    :validate-status="firstIssue ? 'error' : undefined"
    @focusout="onFocusout"
  >
    <slot />
    <div v-if="errorMessage" class="fb-form-item__message">{{ errorMessage }}</div>
  </a-form-item>
</template>
