<script setup lang="ts">
import type { LayoutNode } from '@tim-form/form-builder-core'
import { NodeView } from '@tim-form/form-builder-vue'

/** 标签页布局视图：每个区域一个页签，渲染区域内全部子节点。 */
defineProps<{ node: LayoutNode }>()
</script>

<template>
  <a-tabs>
    <a-tab-pane v-for="region in node.regions" :key="region.id" :title="region.label">
      <NodeView v-for="child in region.nodes" :key="child.id" :node="child" />
    </a-tab-pane>
  </a-tabs>
</template>
