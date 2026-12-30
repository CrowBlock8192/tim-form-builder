<script setup lang="ts">
import { computed } from 'vue'
import type { DisplayNode } from '@tim-form/form-builder-core'

/** 按钮展示视图：不产生填写值；动作分发经注册接口接入（联动任务）。 */
const props = defineProps<{ node: DisplayNode }>()

const p = computed(() => props.node.props ?? {})
</script>

<template>
  <a-button :type="p.variant as string | undefined" :shape="p.shape as string | undefined" :size="p.size as string | undefined" :status="p.status as string | undefined">
    {{ node.label ?? '按钮' }}
  </a-button>
</template>
