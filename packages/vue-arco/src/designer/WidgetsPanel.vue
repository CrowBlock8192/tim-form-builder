<script setup lang="ts">
import { computed, ref } from 'vue'
import draggable from 'vuedraggable'
import { IconCaretDown } from '@arco-design/web-vue/es/icon/index.js'
import { builtinTypes, createNode, generateNodeId, collectIds, type FormNode, type FormSchema, type WidgetTypeMeta } from '@tim-form/form-builder-vue'
import { widgetIcon } from './widget-icons.js'

/**
 * 控件面板：按内置类型元数据分组，拖拽（clone 新节点）或点击添加，支持折叠。
 * 面板不持有业务状态；克隆工厂经 props 注入以保证 id 全局唯一。
 */
const props = defineProps<{
  schema: FormSchema
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'add', type: string): void
}>()

const collapsed = ref(false)

/* 分组折叠:替换整个 Set 保证响应式;默认全展开 */
const expandedGroups = ref(new Set(['layout', 'field', 'display']))

const toggleGroup = (key: string): void => {
  const next = new Set(expandedGroups.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedGroups.value = next
}

const groups = computed(() => {
  const byCategory: Record<string, { type: string; meta: WidgetTypeMeta }[]> = { layout: [], field: [], display: [] }
  for (const [type, meta] of Object.entries(builtinTypes)) byCategory[meta.category]?.push({ type, meta })
  return [
    { key: 'layout', title: '布局组件', items: byCategory.layout },
    { key: 'field', title: '基础组件', items: byCategory.field },
    { key: 'display', title: '展示组件', items: byCategory.display },
  ]
})

// 面板条目只是"类型声明"；落进画布时由 clone 工厂生成带新 id 的完整节点。
// vuedraggable 的 clone 回调入参是列表元素（{ type, meta }），不是类型字符串。
const cloneFromPanel = (element: unknown): FormNode => {
  const type = typeof element === 'string' ? element : (element as { type: string }).type
  const meta = builtinTypes[type]
  if (!meta) throw new Error(`[form-builder] 未注册的节点类型 "${String(type)}"`)
  const taken = collectIds(props.schema.nodes)
  let id = generateNodeId()
  while (taken.has(id)) id = generateNodeId()
  return createNode(meta.type, id, meta)
}
</script>

<template>
  <aside class="fb-widgets-panel" :class="{ 'is-collapsed': collapsed, 'fb-widgets-panel--disabled': disabled }">
    <div class="fb-widgets-panel__title">组件库</div>
    <div v-for="group in groups" :key="group.key" class="fb-widgets-panel__group">
      <button type="button" class="fb-widgets-panel__group-title" @click="toggleGroup(group.key)">
        <icon-caret-down class="fb-widgets-panel__caret" :class="{ 'is-collapsed': !expandedGroups.has(group.key) }" />
        {{ group.title }}
      </button>
      <draggable
        v-show="expandedGroups.has(group.key)"
        :list="group.items"
        item-key="type"
        :group="{ name: 'fb-canvas', pull: 'clone', put: false }"
        :sort="false"
        :clone="cloneFromPanel"
        ghost-class="fb-ghost"
        class="fb-widgets-panel__items"
      >
        <template #item="{ element }">
          <button type="button" class="fb-widget-chip" :title="element.meta.type" @click="emit('add', element.type)">
            <component :is="widgetIcon(element.type)" class="fb-widget-chip__icon" />
            {{ element.meta.title ?? element.type }}
          </button>
        </template>
      </draggable>
    </div>
    <div v-if="disabled" class="fb-widgets-panel__mask" />
    <button
      type="button"
      class="fb-widgets-panel__arrow"
      :class="{ 'is-collapsed': collapsed }"
      :title="collapsed ? '展开组件库' : '收起组件库'"
      @click="collapsed = !collapsed"
    />
  </aside>
</template>
