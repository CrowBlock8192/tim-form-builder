<script setup lang="ts">
import type { LayoutNode } from '@tim-form/form-builder-vue'
import RegionDrop from './RegionDrop.vue'

/** 标签页布局的设计器视图：每个页签一个可拖入区域。 */
defineProps<{ node: LayoutNode }>()
</script>

<template>
  <a-tabs>
    <a-tab-pane v-for="region in node.regions" :key="region.id" :title="region.label" class="fb-design-pane">
      <RegionDrop :list-id="region.id" :nodes="region.nodes" tone="tab" placeholder="拖拽控件到该页签" />
    </a-tab-pane>
  </a-tabs>
</template>
