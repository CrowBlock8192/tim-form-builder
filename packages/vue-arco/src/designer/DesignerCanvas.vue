<script setup lang="ts">
import draggable from 'vuedraggable'
import type { FormNode, FormSchema } from '@tim-form/form-builder-vue'
import { useDesignerCanvas } from './context.js'
import DesignerNode from './DesignerNode.vue'

/**
 * 设计画布：根级拖放列表 + 表单容器（与渲染器一致的 labelAlign/layout/size）。
 * 列表单向绑定 + `@change` 提交快照（受控模式，v-model 会与 props 派生数组失同步）。
 */
const props = defineProps<{ schema: FormSchema }>()

const canvas = useDesignerCanvas()

interface DragChange {
  added?: { element: FormNode; newIndex: number }
  removed?: { element: FormNode; oldIndex: number }
  moved?: { oldIndex: number; newIndex: number }
}

function onChange(evt: DragChange): void {
  if (evt.added) canvas.insertIntoList('root', evt.added.element, evt.added.newIndex)
  else if (evt.removed) canvas.removeFromList('root', evt.removed.element.id)
  else if (evt.moved) canvas.moveInList('root', evt.moved.oldIndex, evt.moved.newIndex)
}
</script>

<template>
  <a-form
    class="fb-design-form"
    :model="{}"
    :layout="schema.form.layout"
    :size="schema.form.size"
    :label-align="schema.form.labelAlign"
  >
    <draggable
      :model-value="schema.nodes"
      item-key="id"
      handle=".fb-drag-handle"
      group="fb-canvas"
      animation="200"
      class="fb-design-canvas"
      :swap-threshold="0.1"
      @change="onChange"
    >
      <template #item="{ element }">
        <DesignerNode :node="element" :readonly="canvas.readonly.value" />
      </template>
      <template #header v-if="schema.nodes.length === 0">
        <div class="fb-design-canvas__empty">请从左侧拖曳或点击控件绘制您的表单</div>
      </template>
    </draggable>
  </a-form>
</template>
