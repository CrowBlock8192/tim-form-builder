<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ARCO_NAMESPACE,
  FormDesigner,
  FormRenderer,
  arcoAdapter,
  validateSchema,
  type FormDesignerHandle,
  type FormRendererHandle,
  type FormSchema,
  type FormValues,
  type ValidationResult,
} from '@tim-form/form-builder'
import migratedFixture from '../../../docs/analyze/fixtures/migrated/legacy-flat-14-fields.migrated.json'

// 旧 Schema 迁移样例（含 upload 节点，用于演示服务未注入的契约行为）
const schema = ref<FormSchema>(migratedFixture as unknown as FormSchema)
const schemaIssues = computed(() => validateSchema(schema.value, { reactionsEnabled: true, declaredNamespaces: arcoAdapter.namespaces }))

/* ---------- 渲染器页签：受控值 + 校验 ---------- */
const values = ref<FormValues>({})
const result = ref<ValidationResult | null>(null)
const rendererRef = ref<FormRendererHandle>()

const handleValidate = async () => {
  result.value = (await rendererRef.value?.validate()) ?? null
}

/* ---------- 设计器页签：受控 schema + 实例方法 ---------- */
const designerRef = ref<FormDesignerHandle>()
const activeTab = ref('designer')
</script>

<template>
  <main class="example">
    <h1>@tim-form/form-builder 消费示例（Vue 3 + Arco）</h1>
    <p>
      适配器：{{ arcoAdapter.name }}（命名空间 {{ ARCO_NAMESPACE }}），已注册视图：
      {{ Object.keys(arcoAdapter.views ?? {}).length }}
    </p>
    <a-alert v-if="schemaIssues.length === 0" type="success">Schema 结构校验通过</a-alert>
    <a-alert v-else type="warning">
      Schema 结构校验发现 {{ schemaIssues.length }} 个问题：
      <div v-for="item in schemaIssues" :key="item.path + item.code">{{ item.path }} — {{ item.code }}</div>
    </a-alert>

    <a-tabs v-model:active-key="activeTab" class="example-tabs">
      <a-tab-pane key="designer" title="设计器">
        <FormDesigner v-model:schema="schema" ref="designerRef" />
      </a-tab-pane>

      <a-tab-pane key="renderer" title="渲染器">
        <a-space class="toolbar">
          <a-button type="primary" @click="handleValidate">校验</a-button>
          <a-button @click="rendererRef?.reset()">重置</a-button>
        </a-space>
        <div class="panels">
          <a-card title="表单" class="panel">
            <FormRenderer ref="rendererRef" v-model:model-value="values" :schema="schema" />
          </a-card>
          <div class="panel">
            <a-card title="受控值（modelValue）">
              <pre class="dump">{{ JSON.stringify(values, null, 2) }}</pre>
            </a-card>
            <a-card v-if="result" :title="result.valid ? '校验通过' : `校验失败（${result.issues.length}）`" class="mt-16">
              <pre class="dump">{{ JSON.stringify(result.issues, null, 2) }}</pre>
            </a-card>
          </div>
        </div>
      </a-tab-pane>
    </a-tabs>
  </main>
</template>

<style scoped>
.example {
  max-width: 1240px;
  margin: 24px auto;
  padding: 0 16px;
}
.toolbar {
  margin: 16px 0;
}
.panels {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.panel {
  flex: 1;
  min-width: 0;
}
.dump {
  max-height: 360px;
  overflow: auto;
  font-size: 12px;
  margin: 0;
}
.mt-16 {
  margin-top: 16px;
}
</style>
