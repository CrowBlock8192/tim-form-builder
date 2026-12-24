<script setup lang="ts">
import { computed, ref } from 'vue'
import { validateSchema, type FormSchema, type FormValues, type SchemaIssue } from '@tim/form-builder-vue'
import { type FormRendererHandle } from '@tim/form-builder-vue'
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
      <a-button-group size="mini">
        <a-button :type="device === 'desktop' ? 'primary' : 'secondary'" @click="$emit('update:device', 'desktop')">桌面</a-button>
        <a-button :type="device === 'mobile' ? 'primary' : 'secondary'" @click="$emit('update:device', 'mobile')">移动</a-button>
      </a-button-group>
      <a-button-group size="mini">
        <a-button @click="props.handle.undo()">撤销</a-button>
        <a-button @click="props.handle.redo()">重做</a-button>
      </a-button-group>
      <a-button size="mini" @click="toggleFullscreen">全屏</a-button>
      <a-tag v-if="issueCount > 0" color="orangered" size="small">Schema 错误 {{ issueCount }}</a-tag>
    </a-space>
    <a-space size="small">
      <a-button size="mini" @click="openPreview">预览</a-button>
      <a-button size="mini" @click="openSchema">Schema</a-button>
      <a-popconfirm content="确认清空画布？" @ok="clearCanvas">
        <a-button size="mini" status="danger">清空</a-button>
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
