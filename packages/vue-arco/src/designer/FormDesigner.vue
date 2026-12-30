<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import {
  useFormDesigner,
  validateSchema,
  type FormDesignerEmits,
  type FormDesignerHandle,
  type FormDesignerProps,
  type FormSchema,
} from '@tim-form/form-builder-vue'
import { arcoAdapter } from '../adapter.js'
import { designerCanvasKey } from './context.js'
import WidgetsPanel from './WidgetsPanel.vue'
import DesignerCanvas from './DesignerCanvas.vue'
import AttributePanel from './AttributePanel.vue'
import Toolbar from './DesignToolbar.vue'

/**
 * `FormDesigner`（Arco 默认组合）：控件面板 + 设计画布 + 属性面板 + 工具栏。
 * 设计器绝不修改传入 Schema；全部变更经 `update:schema` 发出新快照。
 */
const props = defineProps<FormDesignerProps>()
const emit = defineEmits<FormDesignerEmits>()

const designer = useFormDesigner(props, emit, arcoAdapter)

provide(designerCanvasKey, {
  selectedId: designer.selectedId,
  select: designer.select,
  copyNode: designer.cloneNodeById,
  removeNode: designer.removeNodeById,
  insertIntoList: designer.insertIntoList,
  removeFromList: designer.removeFromList,
  moveInList: designer.moveInList,
  patchNode: designer.patchNodeById,
  updateFormConfig: designer.updateFormConfig,
  readonly: computed(() => props.readonly === true),
})

// Schema 变化同步结构校验结果（unknown 断开递归类型推断，见 useFormDesigner 注记）
watch(
  () => props.schema as unknown,
  (value) => emit('issues-change', validateSchema(value as FormSchema, { reactionsEnabled: true, declaredNamespaces: arcoAdapter.namespaces })),
  { immediate: true },
)

const device = ref<'desktop' | 'mobile'>('desktop')
const rootRef = ref<HTMLElement>()

defineExpose<FormDesignerHandle>(designer.handle)
</script>

<template>
  <div ref="rootRef" class="fb-designer" :class="{ 'fb-designer--readonly': props.readonly }">
    <Toolbar :schema="props.schema" :device="device" :handle="designer.handle" @update:device="device = $event" @apply="designer.applyChange" />
    <div class="fb-designer__body">
      <WidgetsPanel :schema="props.schema" :disabled="props.readonly" @add="(type) => designer.addNode(type)" />
      <div class="fb-designer__stage">
        <div class="fb-designer__paper" :class="{ 'fb-designer__paper--mobile': device === 'mobile' }" @click="designer.select(null)">
          <DesignerCanvas :schema="props.schema" />
        </div>
      </div>
      <AttributePanel :schema="props.schema" />
    </div>
  </div>
</template>
