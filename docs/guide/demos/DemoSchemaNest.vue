<script setup lang="ts">
import { ref } from 'vue'
import { FormRenderer, type FormSchema, type FormValues } from '@tim-form/form-builder'

const schema: FormSchema = {
  schemaVersion: 1,
  form: { layout: 'vertical', size: 'medium', labelAlign: 'left' },
  nodes: [
    {
      kind: 'layout',
      id: 'grid1',
      type: 'grid',
      regions: [
        {
          id: 'grid1-r0',
          span: 12,
          nodes: [
            {
              kind: 'field',
              id: 'city',
              type: 'select',
              label: '城市',
              source: { kind: 'static', options: [{ label: '济南', value: 'jn' }, { label: '青岛', value: 'qd' }] },
            },
          ],
        },
        { id: 'grid1-r1', span: 12, nodes: [{ kind: 'field', id: 'age', type: 'input-number', label: '年龄' }] },
      ],
    },
    {
      kind: 'layout',
      id: 'tab1',
      type: 'tab',
      regions: [
        { id: 'tab1-r0', label: '基本信息', nodes: [{ kind: 'field', id: 'name', type: 'input', label: '姓名' }] },
        { id: 'tab1-r1', label: '备注', nodes: [{ kind: 'field', id: 'remark', type: 'textarea', label: '备注' }] },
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
