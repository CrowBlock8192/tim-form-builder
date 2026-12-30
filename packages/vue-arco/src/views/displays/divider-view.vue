<script setup lang="ts">
import { computed } from 'vue'
import type { DisplayNode } from '@tim-form/form-builder-core'

/** 分割线展示视图：不产生填写值。 */
const props = defineProps<{ node: DisplayNode }>()

const p = computed(() => props.node.props ?? {})
</script>

<template>
  <a-divider :orientation="p.orientation as 'left' | 'right' | 'center' | undefined" :line-type="p.lineType as string | undefined">
    {{ node.hideLabel ? undefined : node.label }}
  </a-divider>
</template>
