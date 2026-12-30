<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  IconCode,
  IconDelete,
  IconDesktop,
  IconEye,
  IconFullscreen,
  IconMobile,
  IconRedo,
  IconUndo,
} from '@arco-design/web-vue/es/icon/index.js'
import { validateSchema, type FormSchema, type FormValues, type SchemaIssue } from '@tim-form/form-builder-vue'
import { type FormRendererHandle } from '@tim-form/form-builder-vue'
import FormRenderer from '../form-renderer/FormRenderer.vue'

/**
 * 设计器工具栏：设备切换、全屏、撤销/重做、预览（表单/Schema）、JSON 导入导出、清空。
 * 提示一律就地渲染（a-alert），不使用全局 Message。
 */
const props = defineProps<{
  schema: FormSchema
  device: 'desktop' | 'mobile'
  handle: {
    getSchema(): FormSchema
    validateSchema(): SchemaIssue[]
    importSchema(raw: string): { ok: boolean; issues: SchemaIssue[] }
    undo(): void
    redo(): void
  }
}>()

const device = computed(() => props.device)

const emit = defineEmits<{
  (e: 'update:device', value: 'desktop' | 'mobile'): void
  (e: 'apply', next: FormSchema): void
}>()

const modal = ref<'' | 'preview' | 'schema'>('')
const jsonText = ref('')
const jsonError = ref('')
const previewRef = ref<FormRendererHandle>()
const previewValues = ref<FormValues>({})
const previewResult = ref<{ valid: boolean; issues: { fieldId: string; code: string; message: string }[] } | null>(null)

function openPreview(): void {
  previewValues.value = {}
  previewResult.value = null
  modal.value = 'preview'
}

function openSchema(): void {
  jsonText.value = JSON.stringify(props.schema, null, 2)
  jsonError.value = ''
  modal.value = 'schema'
}

function importJson(): void {
  const result = props.handle.importSchema(jsonText.value)
  if (result.ok) {
    jsonError.value = ''
    modal.value = ''
  } else {
    jsonError.value = result.issues.map((i) => `${i.path || '/'} — ${i.message}`).join('\n') || '导入失败'
  }
}

function clearCanvas(): void {
  emit('apply', { ...props.schema, nodes: [] })
}

function toggleFullscreen(): void {
  const el = rootRef.value?.closest('.fb-designer')
  if (!document.fullscreenElement) void el?.requestFullscreen?.()
  else void document.exitFullscreen?.()
}

function runPreviewValidate(): void {
  const renderer = previewRef.value
  if (!renderer) return
  void renderer.validate().then((r) => {
    previewResult.value = r
  })
}

const issueCount = computed(() => props.handle.validateSchema().filter((i) => i.severity === 'error').length)

const rootRef = ref<HTMLElement>()
defineExpose({ rootRef })
</script>

<template>
  <div class="fb-design-toolbar">
    <a-space size="small">
      <button
        type="button"
        class="fb-design-toolbar__icon-btn"
        :class="{ 'is-active': device === 'desktop' }"
        title="桌面"
        @click="$emit('update:device', 'desktop')"
      >
        <icon-desktop />
      </button>
      <button
        type="button"
        class="fb-design-toolbar__icon-btn"
        :class="{ 'is-active': device === 'mobile' }"
        title="移动"
        @click="$emit('update:device', 'mobile')"
      >
        <icon-mobile />
      </button>
      <span class="fb-design-toolbar__divider" />
      <a-button size="mini" type="text" title="撤销" @click="props.handle.undo()">
        <template #icon><icon-undo /></template>
      </a-button>
      <a-button size="mini" type="text" title="重做" @click="props.handle.redo()">
        <template #icon><icon-redo /></template>
      </a-button>
      <a-button size="mini" type="text" title="全屏" @click="toggleFullscreen">
        <template #icon><icon-fullscreen /></template>
      </a-button>
      <a-tag v-if="issueCount > 0" color="orangered" size="small">Schema 错误 {{ issueCount }}</a-tag>
    </a-space>
    <a-space size="small">
      <a-button size="mini" type="text" @click="openPreview">
        <template #icon><icon-eye /></template>
        预览
      </a-button>
      <a-button size="mini" type="text" @click="openSchema">
        <template #icon><icon-code /></template>
        Schema
      </a-button>
      <a-popconfirm content="确认清空画布？" @ok="clearCanvas">
        <a-button size="mini" type="text" status="danger">
          <template #icon><icon-delete /></template>
          清空
        </a-button>
      </a-popconfirm>
    </a-space>

    <!-- 表单预览 -->
    <a-modal :visible="modal === 'preview'" title="表单预览" :footer="false" title-align="start" unmount-on-close render-to-body @cancel="modal = ''">
      <FormRenderer ref="previewRef" v-model:model-value="previewValues" :schema="props.schema" />
      <a-space class="fb-design-toolbar__preview-actions">
        <a-button type="primary" size="small" @click="runPreviewValidate">校验并获取数据</a-button>
      </a-space>
      <pre v-if="previewResult" class="fb-json-dump">{{ JSON.stringify(previewResult, null, 2) }}</pre>
    </a-modal>

    <!-- Schema JSON -->
    <a-modal :visible="modal === 'schema'" title="Schema JSON（查看 / 导入 / 导出）" :footer="false" title-align="start" unmount-on-close render-to-body @cancel="modal = ''">
      <a-alert v-if="jsonError" type="error">{{ jsonError }}</a-alert>
      <a-textarea v-model="jsonText" :auto-size="{ minRows: 12, maxRows: 24 }" class="fb-design-toolbar__json" />
      <a-space class="fb-design-toolbar__preview-actions">
        <a-button type="primary" size="small" @click="importJson">导入画布</a-button>
        <a-button size="small" @click="openSchema">从画布刷新</a-button>
      </a-space>
    </a-modal>
  </div>
</template>
