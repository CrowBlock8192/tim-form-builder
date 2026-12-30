<script setup lang="ts">
import { computed } from 'vue'
import type { DisplayNode } from '@tim-form/form-builder-core'

/** 文本展示视图：不产生填写值。 */
const props = defineProps<{ node: DisplayNode }>()

const p = computed(() => props.node.props ?? {})
</script>

<template>
  <a-typography-text :type="p.variant as string | undefined">
    {{ node.label ?? '文本' }}
  </a-typography-text>
</template>
