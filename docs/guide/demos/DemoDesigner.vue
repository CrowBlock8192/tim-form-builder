<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import { FormDesigner, type FormDesignerHandle, type FormSchema } from '@tim-form/form-builder'

// 以 shallowRef 持有 Schema：FormSchema 为递归 JSON 树，整条替换无需深响应，
// 且可避免深 ref 的代理包装与设计器内部快照的对象身份不一致（会导致撤销历史被重置）
const schema = shallowRef<FormSchema>({
  schemaVersion: 1,
  form: { layout: 'vertical', size: 'medium', labelAlign: 'left' },
  nodes: [{ kind: 'field', id: 'name', type: 'input', label: '姓名' }],
})
const designerRef = ref<FormDesignerHandle>()
const dumped = ref('')

const handleGetSchema = () => {
  dumped.value = JSON.stringify(designerRef.value?.getSchema() ?? schema.value, null, 2)
}
</script>

<template>
  <ClientOnly>
    <div class="demo-box">
      <a-space class="demo-toolbar">
        <a-button type="primary" @click="handleGetSchema">取当前 Schema</a-button>
        <a-button @click="designerRef?.undo()">撤销</a-button>
      </a-space>
      <FormDesigner v-model:schema="schema" ref="designerRef" />
      <pre v-if="dumped" class="demo-dump">{{ dumped }}</pre>
    </div>
  </ClientOnly>
</template>

<style scoped>
.demo-box { border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 16px; }
.demo-toolbar { margin-bottom: 12px; }
.demo-dump { font-size: 12px; max-height: 280px; overflow: auto; }
</style>
