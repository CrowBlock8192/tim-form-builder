<script setup lang="ts">
import { computed } from 'vue'
import type { LayoutNode } from '@tim-form/form-builder-core'
import { NodeView } from '@tim-form/form-builder-vue'

/** 栅格布局视图：渲染区域内全部子节点（修正旧版只渲染首个的缺陷）。 */
const props = defineProps<{ node: LayoutNode }>()

const p = computed(() => props.node.props ?? {})
</script>

<template>
  <a-row :gutter="(p.gutter as number | undefined) ?? 16" :align="(p.align as string | undefined) ?? 'stretch'" :justify="(p.justify as string | undefined) ?? 'start'">
    <a-col v-for="region in node.regions" :key="region.id" class="fb-col" :span="region.span ?? 24">
      <NodeView v-for="child in region.nodes" :key="child.id" :node="child" />
    </a-col>
  </a-row>
</template>
