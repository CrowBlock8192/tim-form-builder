<script setup lang="ts">
import { computed } from 'vue'
import draggable from 'vuedraggable'
import type { FormNode } from '@tim/form-builder-vue'
import { useDesignerCanvas } from './context.js'
import DesignerNode from './DesignerNode.vue'

/** 布局区域的拖放列表：跨列表拖入/排序，经上下文整体替换该区域。 */
const props = defineProps<{
  listId: string
  nodes: FormNode[]
  placeholder?: string
}>()

const canvas = useDesignerCanvas()
const model = computed<FormNode[]>({
  get: () => props.nodes,
  set: (next) => canvas.replaceList(props.listId, next),
})
</script>

<template>
  <draggable
    v-model="model"
    item-key="id"
    handle=".fb-drag-handle"
    group="fb-canvas"
    animation="200"
    class="fb-region-drop"
    :class="{ 'fb-region-drop--empty': nodes.length === 0 }"
    :swap-threshold="0.1"
  >
    <template #item="{ element }">
      <DesignerNode :node="element" :selected="canvas.selectedId.value === element.id" :readonly="canvas.readonly.value" />
    </template>
    <template #header v-if="nodes.length === 0">
      <div class="fb-region-empty">{{ placeholder ?? '拖拽控件到此处' }}</div>
    </template>
  </draggable>
</template>
