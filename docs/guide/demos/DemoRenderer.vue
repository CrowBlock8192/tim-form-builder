<script setup lang="ts">
import { ref } from 'vue'
import { FormRenderer, type FormRendererHandle, type FormSchema, type FormValues, type ValidationResult } from '@tim-form/form-builder'

const schema: FormSchema = {
  schemaVersion: 1,
  form: { layout: 'vertical', size: 'medium', labelAlign: 'left' },
  nodes: [
    { kind: 'field', id: 'name', type: 'input', label: '姓名', required: true },
    { kind: 'field', id: 'age', type: 'input-number', label: '年龄' },
    {
      kind: 'field',
      id: 'gender',
      type: 'select',
      label: '性别',
      source: { kind: 'static', options: [{ label: '男', value: 'M' }, { label: '女', value: 'F' }] },
    },
  ],
}
const values = ref<FormValues>({ name: '张三', gender: 'M' })
const rendererRef = ref<FormRendererHandle>()
const result = ref<ValidationResult | null>(null)

const handleValidate = async () => {
  result.value = (await rendererRef.value?.validate()) ?? null
}

const handleReset = () => {
  rendererRef.value?.reset()
  result.value = null
}
</script>

<template>
  <ClientOnly>
    <div class="demo-box">
      <a-space class="demo-toolbar">
        <a-button type="primary" @click="handleValidate">校验</a-button>
        <a-button @click="handleReset">重置</a-button>
      </a-space>
      <div class="demo-panels">
        <FormRenderer ref="rendererRef" v-model:model-value="values" :schema="schema" />
        <div class="demo-side">
          <div class="demo-side__title">受控值（modelValue）</div>
          <pre class="demo-dump">{{ JSON.stringify(values, null, 2) }}</pre>
          <template v-if="result">
            <div class="demo-side__title">{{ result.valid ? '校验通过' : `校验失败（${result.issues.length}）` }}</div>
            <pre class="demo-dump">{{ JSON.stringify(result.issues, null, 2) }}</pre>
          </template>
        </div>
      </div>
    </div>
  </ClientOnly>
</template>

<style scoped>
.demo-box { border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 16px; }
.demo-toolbar { margin-bottom: 12px; }
.demo-panels { display: flex; gap: 16px; align-items: flex-start; }
.demo-panels > :first-child { flex: 1; min-width: 0; }
.demo-side { flex: 1; min-width: 0; }
.demo-side__title { font-size: 13px; font-weight: 600; margin: 8px 0 4px; }
.demo-dump { font-size: 12px; max-height: 260px; overflow: auto; }
</style>
