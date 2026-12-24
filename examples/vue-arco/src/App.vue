<script setup lang="ts">
import { computed } from 'vue'
import {
  ARCO_NAMESPACE,
  arcoAdapter,
  validateSchema,
  type FormSchema,
  type SchemaIssue,
} from '@tim/form-builder'

// 最小样例 Schema：验证公共入口的类型解析、协议函数调用与结构校验结果
const schema: FormSchema = {
  schemaVersion: 1,
  form: { layout: 'vertical', size: 'medium', labelAlign: 'left' },
  nodes: [
    { kind: 'field', id: 'demoName', type: 'input', label: '姓名', required: true },
    {
      kind: 'field',
      id: 'demoLevel',
      type: 'select',
      label: '优先级',
      source: {
        kind: 'static',
        options: [
          { label: '普通', value: 'normal' },
          { label: '紧急', value: 'urgent' },
        ],
      },
    },
  ],
}

const issues = computed<SchemaIssue[]>(() => validateSchema(schema))
const errors = computed(() => issues.value.filter((i) => i.severity === 'error'))
</script>

<template>
  <main class="example">
    <h1>@tim/form-builder 消费示例</h1>
    <p>
      适配器：{{ arcoAdapter.name }}（命名空间 {{ ARCO_NAMESPACE }}），视图注册数：
      {{ Object.keys(arcoAdapter.views ?? {}).length }}
    </p>
    <a-alert v-if="errors.length === 0" type="success">
      Schema 校验通过，共 {{ schema.nodes.length }} 个节点
    </a-alert>
    <a-alert v-else type="error">
      Schema 校验存在 {{ errors.length }} 个错误：
      <ul>
        <li v-for="item in errors" :key="item.code + item.path">
          {{ item.path }} — {{ item.code }}：{{ item.message }}
        </li>
      </ul>
    </a-alert>
  </main>
</template>

<style scoped>
.example {
  max-width: 720px;
  margin: 24px auto;
  padding: 0 16px;
}
</style>
