<script setup lang="ts">
import { ref } from 'vue'
import { FormRenderer, type FormSchema, type FormValues } from '@tim-form/form-builder'

const opt = (prefix: string) => ({ kind: 'static' as const, options: [{ label: `${prefix}1`, value: `${prefix}-1` }, { label: `${prefix}2`, value: `${prefix}-2` }] })

const schema: FormSchema = {
  schemaVersion: 1,
  form: { layout: 'vertical', size: 'medium', labelAlign: 'left' },
  nodes: [
    {
      kind: 'layout',
      id: 'fgrid',
      type: 'grid',
      regions: [
        {
          id: 'fgrid-r0',
          span: 12,
          nodes: [
            { kind: 'field', id: 'f-input', type: 'input', label: '输入框' },
            { kind: 'field', id: 'f-textarea', type: 'textarea', label: '文本框' },
            { kind: 'field', id: 'f-number', type: 'input-number', label: '数字输入框' },
            { kind: 'field', id: 'f-tag', type: 'input-tag', label: '标签输入框' },
            { kind: 'field', id: 'f-select', type: 'select', label: '下拉选择器', source: opt('下拉选项') },
            { kind: 'field', id: 'f-radio', type: 'radio', label: '单选框组', source: opt('单选项') },
            { kind: 'field', id: 'f-checkbox', type: 'checkbox', label: '多选框组', source: opt('多选项'), defaultValue: [] },
          ],
        },
        {
          id: 'fgrid-r1',
          span: 12,
          nodes: [
            { kind: 'field', id: 'f-switch', type: 'switch', label: '开关' },
            { kind: 'field', id: 'f-rate', type: 'rate', label: '评分' },
            { kind: 'field', id: 'f-slider', type: 'slider', label: '滑块' },
            { kind: 'field', id: 'f-date', type: 'date-picker', label: '日期选择器' },
            { kind: 'field', id: 'f-cascader', type: 'cascader', label: '级联选择器', source: { kind: 'static', options: [{ label: '山东省', value: '1', children: [{ label: '济南', value: '1-1' }] }] } },
            { kind: 'display', id: 'f-divider', type: 'divider', label: '分割线', hideLabel: true },
            { kind: 'field', id: 'f-upload', type: 'upload', label: '上传', props: { listType: 'picture' } },
          ],
        },
      ],
    },
  ],
}
const values = ref<FormValues>({})
</script>

<template>
  <ClientOnly>
    <div class="demo-box">
      <FormRenderer v-model:model-value="values" :schema="schema" />
      <pre class="demo-dump">{{ JSON.stringify(values, null, 2) }}</pre>
    </div>
  </ClientOnly>
</template>

<style scoped>
.demo-box { border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 16px; }
.demo-dump { font-size: 12px; max-height: 200px; overflow: auto; }
</style>
