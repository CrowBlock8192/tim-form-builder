<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { FieldNode } from '@tim-form/form-builder-core'
import { useFieldValue, useUploadField } from '@tim-form/form-builder-vue'
import FieldFormItem from '../../common/FieldFormItem.vue'

/**
 * 上传视图：a-upload 仅做选择器（auto-upload=false），列表/进度/重试/删除按
 * `UploadTaskItem[]` 自绘——契约 docs/dev/reference/form-builder-api-contract.md §5。
 * 设计态画布无 `services.upload` 时显示禁用选择器（可见不可用）；配置错误告警仅生产渲染态。
 */
const props = defineProps<{ node: FieldNode }>()

const { services, designing, disabled: formDisabled, reactionDisabled } = useFieldValue(props.node.id)
const { items, addFiles, removeItem, abortItem, retryItem, stopAll } = useUploadField(props.node)

const disabled = computed(() => formDisabled.value || props.node.disabled === true || reactionDisabled.value.has(props.node.id))
const p = computed(() => props.node.props ?? {})
const num = (v: unknown) => (typeof v === 'number' ? v : undefined)
const listType = computed(() => (p.value.listType === 'text' ? 'text' : 'picture'))
const acceptStr = computed(() => {
  const a = p.value.accept
  return Array.isArray(a) ? a.join(',') : typeof a === 'string' ? a : ''
})
const runtimeReady = computed(() => designing || typeof services.upload === 'function')

// 选择器只做选文件：收集后立即清空其内部列表（自绘列表是唯一状态源）
const pickerFiles = ref<unknown[]>([])
const onPickerChange = (fileList: Array<{ file?: unknown }>): void => {
  addFiles(fileList.map((f) => f.file))
  pickerFiles.value = []
}
const onRemove = (item: (typeof items.value)[number]): void => {
  if (item.status === 'uploading') abortItem(item)
  else void removeItem(item)
}
onBeforeUnmount(stopAll)

defineExpose({ items, addFiles, removeItem, retryItem, abortItem })
</script>

<template>
  <FieldFormItem :node="node">
    <a-alert v-if="!runtimeReady" type="error">
      上传服务未注入（services.upload），该字段暂不可用
    </a-alert>
    <div v-else class="fb-upload">
      <a-upload
        v-model:file-list="pickerFiles"
        :disabled="disabled || designing"
        :multiple="p.multiple === true"
        :limit="num(p.limit)"
        :accept="acceptStr"
        :draggable="p.draggable === true"
        :auto-upload="false"
        @change="onPickerChange"
      >
        <template #upload-button>
          <div v-if="listType === 'picture'" class="fb-upload__card">+</div>
          <a-button v-else size="small">选择文件</a-button>
        </template>
      </a-upload>
      <div class="fb-upload-list" :class="`is-${listType}`">
        <div v-for="(item, i) in items" :key="i" class="fb-upload-item" :class="`is-${item.status}`">
          <span class="fb-upload-item__name">{{ item.file.name }}</span>
          <a-progress v-if="item.status === 'uploading'" class="fb-upload-item__progress" :percent="item.percent ?? 0" size="small" />
          <span v-if="item.status === 'error' || item.removeFailed" class="fb-upload-item__error">{{ item.error }}</span>
          <button
            v-if="item.status === 'error'"
            class="fb-upload-item__retry"
            type="button"
            @click="retryItem(item)"
          >重试</button>
          <button class="fb-upload-item__remove" type="button" @click="onRemove(item)">×</button>
        </div>
      </div>
      <div v-if="p.tip" class="fb-upload-tip">{{ p.tip }}</div>
    </div>
  </FieldFormItem>
</template>
