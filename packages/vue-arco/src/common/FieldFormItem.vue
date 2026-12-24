<script setup lang="ts">
import { computed } from 'vue'
import { resolveEffectiveRules, type FieldNode } from '@tim/form-builder-core'
import { useFieldValue } from '@tim/form-builder-vue'

/**
 * 字段视图的公共 `a-form-item` 包装：标签、必填星号、tooltip 与核心校验的错误展示。
 * 校验由渲染器（核心语义）执行，这里只负责展示。
 */
const props = defineProps<{ node: FieldNode }>()

const { issues } = useFieldValue(props.node.id)
const required = computed(() => resolveEffectiveRules(props.node).some((rule) => rule.required === true))
const firstIssue = computed(() => issues.value[0])
</script>

<template>
  <a-form-item
    class="fb-form-item"
    :field="node.id"
    :data-fb-field="node.id"
    :label="node.hideLabel ? undefined : node.label"
    :hide-label="node.hideLabel"
    :tooltip="node.tooltip"
    :required="required"
    :validate-status="firstIssue ? 'error' : undefined"
    :error="firstIssue?.message"
  >
    <slot />
  </a-form-item>
</template>
