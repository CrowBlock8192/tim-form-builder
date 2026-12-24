<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode } from '@tim/form-builder-core'
import { useFieldValue } from '@tim/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'

/**
 * 上传视图（占位）：契约已定（docs/analyze/form-builder-api-contract.md §5），
 * 上传运行时由独立任务实现。未注入 `services.upload` 时按契约展示配置错误。
 */
const props = defineProps<{ node: FieldNode }>()

const { services } = useFieldValue(props.node.id)
const p = computed(() => props.node.props ?? {})
</script>

<template>
  <FieldFormItem :node="node">
    <a-alert v-if="typeof services.upload !== 'function'" type="error">
      上传服务未注入（services.upload），该字段暂不可用
    </a-alert>
    <a-alert v-else type="warning">上传运行时尚未实现（props: {{ JSON.stringify(p) }}）</a-alert>
  </FieldFormItem>
</template>
