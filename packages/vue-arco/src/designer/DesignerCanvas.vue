<script setup lang="ts">
import { computed } from 'vue'
import draggable from 'vuedraggable'
import type { FormNode, FormSchema } from '@tim/form-builder-vue'
import { useDesignerCanvas } from './context.js'
import DesignerNode from './DesignerNode.vue'

/** 设计画布：根级拖放列表 + 表单容器（与渲染器一致的 labelAlign/layout/size）。 */
const props = defineProps<{ schema: FormSchema }>()

const canvas = useDesignerCanvas()

const rootList = computed<FormNode[]>({
  get: () => props.schema.nodes,
  set: (next) => canvas.replaceList('root', next),
})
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
      v-model="rootList"
      item-key="id"
      handle=".fb-drag-handle"
      group="fb-canvas"
      animation="200"
      class="fb-design-canvas"
      :swap-threshold="0.1"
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
