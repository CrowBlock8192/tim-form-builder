<script setup lang="ts">
import draggable from 'vuedraggable'
import type { FormNode } from '@tim-form/form-builder-vue'
import { useDesignerCanvas } from './context.js'
import DesignerNode from './DesignerNode.vue'

/**
 * 布局区域的拖放列表：单向绑定 + `@change` 提交快照（受控模式，v-model 会与 props 派生数组失同步）。
 * tone 决定区域底色（栅格灰 / 页签绿）。
 */
const props = defineProps<{
  listId: string
  nodes: FormNode[]
  placeholder?: string
  tone?: 'grid' | 'tab'
}>()

const canvas = useDesignerCanvas()

interface DragChange {
  added?: { element: FormNode; newIndex: number }
  removed?: { element: FormNode; oldIndex: number }
  moved?: { oldIndex: number; newIndex: number }
}

function onChange(evt: DragChange): void {
  if (evt.added) canvas.insertIntoList(props.listId, evt.added.element, evt.added.newIndex)
  else if (evt.removed) canvas.removeFromList(props.listId, evt.removed.element.id)
  else if (evt.moved) canvas.moveInList(props.listId, evt.moved.oldIndex, evt.moved.newIndex)
}
</script>

<template>
  <draggable
    :model-value="nodes"
    item-key="id"
    handle=".fb-drag-handle"
    group="fb-canvas"
    animation="200"
    class="fb-region-drop"
    :class="{ 'fb-region-drop--empty': nodes.length === 0, 'fb-region-drop--tab': props.tone === 'tab' }"
    :swap-threshold="0.1"
    @change="onChange"
  >
    <template #item="{ element }">
      <DesignerNode :node="element" :selected="canvas.selectedId.value === element.id" :readonly="canvas.readonly.value" />
    </template>
    <template #header v-if="nodes.length === 0">
      <div class="fb-region-empty">{{ placeholder ?? '拖拽控件到此处' }}</div>
    </template>
  </draggable>
</template>
