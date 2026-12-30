<script setup lang="ts">
import { computed } from 'vue'
import type { LayoutNode } from '@tim-form/form-builder-vue'
import RegionDrop from './RegionDrop.vue'

/** 栅格布局的设计器视图：每列一个可拖入区域（渲染全部子节点）。 */
const props = defineProps<{ node: LayoutNode }>()

const p = computed(() => props.node.props ?? {})
</script>

<template>
  <a-row :gutter="(p.gutter as number | undefined) ?? 16" :align="(p.align as string | undefined) ?? 'stretch'" :justify="(p.justify as string | undefined) ?? 'start'">
    <a-col v-for="region in node.regions" :key="region.id" class="fb-design-col" :span="region.span ?? 24">
      <RegionDrop :list-id="region.id" :nodes="region.nodes" tone="grid" placeholder="拖拽控件到该列" />
    </a-col>
  </a-row>
</template>
