<script setup lang="ts">
import { ref, watch } from 'vue'
import type { FormNode } from '@tim-form/form-builder-vue'

/** JSON 编辑区：失焦时解析并提交；非法 JSON 不改画布并就地报错。 */
const props = defineProps<{
  /** 当前值（将被序列化展示）。 */
  value: unknown
  /** 值变化时上报解析结果。 */
  commit: (parsed: unknown) => void
  placeholder?: string
  rows?: number
}>()

const text = ref('')
const error = ref('')

watch(
  () => props.value,
  (value) => {
    text.value =
      value === undefined || value === null
        ? ''
        : JSON.stringify(value, null, 2)
    error.value = ''
  },
  { immediate: true },
)

function apply(): void {
  const raw = text.value.trim()
  if (raw === '') {
    error.value = ''
    props.commit(undefined)
    return
  }
  try {
    error.value = ''
    props.commit(JSON.parse(raw))
  } catch (err) {
    error.value = `JSON 解析失败：${(err as Error).message}`
  }
}
</script>

<template>
  <div class="w-full">
    <a-textarea
      v-model="text"
      :placeholder="placeholder ?? 'JSON'"
      :auto-size="{ minRows: rows ?? 3, maxRows: 12 }"
      size="small"
      @blur="apply"
    />
    <div v-if="error" class="fb-editor-error">{{ error }}</div>
  </div>
</template>
