<script setup lang="ts">
import { computed } from 'vue'
import { useRendererContext, type FormNode } from '@tim-form/form-builder-vue'
import { useDesignerCanvas } from './context.js'
import GridDesigner from './GridDesigner.vue'
import TabDesigner from './TabDesigner.vue'

/**
 * 画布节点包装：选中遮罩 + 拖拽柄 + 复制/删除操作。
 * 字段/展示节点直接复用渲染器视图（WYSIWYG）；布局节点用设计器专用结构（区域可拖入）。
 */
const props = defineProps<{
  node: FormNode
  readonly?: boolean
}>()

const ctx = useRendererContext()
const canvas = useDesignerCanvas()

const view = computed(() => ctx.views[props.node.type]?.renderer)
const title = computed(() => (ctx.metas[props.node.type]?.title ?? props.node.type) as string)
const selected = computed(() => canvas.selectedId.value === props.node.id)
</script>

<template>
  <div
    class="fb-design-node"
    :class="{ 'is-selected': selected, 'is-readonly': readonly }"
    :data-node-id="node.id"
    @click.stop="canvas.select(props.node.id)"
  >
    <!-- 布局节点：设计器专用（区域列表可拖入子节点） -->
    <template v-if="node.kind === 'layout'">
      <GridDesigner v-if="node.type === 'grid'" :node="node" />
      <TabDesigner v-else-if="node.type === 'tab'" :node="node" />
    </template>

    <!-- 字段/展示节点：复用渲染器视图 -->
    <template v-else>
      <component :is="view" v-if="view" :node="node" />
      <div v-else class="fb-design-node__unknown">未知类型：{{ node.type }}</div>
      <!-- 透明遮罩：拦截控件交互（聚焦/输入），点击落在节点上完成选中（迁移自旧 wrapper-col::after） -->
      <div class="fb-design-node__overlay" />
    </template>

    <span class="fb-design-node__type">{{ title }}</span>
    <span class="fb-design-node__id">{{ node.id }}</span>

    <template v-if="selected && !canvas.readonly.value">
      <button type="button" class="fb-design-node__handle fb-drag-handle" title="拖拽排序">⋮⋮</button>
      <div class="fb-design-node__actions">
        <button type="button" class="fb-design-node__btn" title="复制" @click.stop="canvas.copyNode(props.node.id)">复制</button>
        <button type="button" class="fb-design-node__btn" title="删除" @click.stop="canvas.removeNode(props.node.id)">删除</button>
      </div>
    </template>
  </div>
</template>
