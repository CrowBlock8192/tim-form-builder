<script setup lang="ts">
import { ref } from 'vue'
import { FormRenderer, type FormRendererHandle, type FormSchema, type FormValues } from '@tim-form/form-builder'

const schema: FormSchema = {
  schemaVersion: 1,
  form: { layout: 'vertical', size: 'medium', labelAlign: 'left' },
  nodes: [
    { kind: 'field', id: 'name', type: 'input', label: '姓名', required: true },
    { kind: 'field', id: 'age', type: 'input-number', label: '年龄' },
  ],
}
const values = ref<FormValues>({})
const rendererRef = ref<FormRendererHandle>()
const result = ref('')

const handleValidate = async () => {
  const r = await rendererRef.value?.validate()
  result.value = r ? (r.valid ? '校验通过' : `校验失败（${r.issues.length} 项）`) : ''
}
</script>

<template>
  <ClientOnly>
    <div class="demo-box">
      <FormRenderer ref="rendererRef" :schema="schema" v-model:model-value="values" />
      <a-space>
        <a-button type="primary" @click="handleValidate">校验</a-button>
        <a-button @click="rendererRef?.reset()">重置</a-button>
      </a-space>
      <pre class="demo-dump">{{ JSON.stringify(values, null, 2) }}</pre>
      <a-alert v-if="result" :type="result.startsWith('校验通过') ? 'success' : 'warning'">{{ result }}</a-alert>
    </div>
  </ClientOnly>
</template>

<style scoped>
.demo-box { border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 16px; }
.demo-dump { font-size: 12px; }
</style>
