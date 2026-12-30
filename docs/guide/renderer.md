# 渲染器

`FormRenderer` 加载一份 Schema 完成渲染、回显、校验与取值。下面的 demo 已预置「张三」作回显，可直接操作：

<DemoRenderer />

<script setup>
import DemoRenderer from './demos/DemoRenderer.vue'
</script>

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { FormRenderer, type FormSchema, type FormValues } from '@tim-form/form-builder'

const schema: FormSchema = { /* 同设计器产出的 Schema */ }
const values = ref<FormValues>({})
</script>

<template>
  <FormRenderer v-model:model-value="values" :schema="schema" />
</template>
```

## 数据回显

把已有数据赋给 `modelValue`（`v-model:model-value`），渲染器按字段 id 对号入座——demo 初始的「张三 / 男」即是回显效果。回显数据里多余的字段被保留，缺失的字段按默认值处理。

## 取值与校验

- **取值**：`modelValue` 本身就是表单值，受控双向——无需在提交时额外收集。
- **校验**：实例方法 `validate()` 返回 `{ valid, issues }`，`issues` 每项含 `fieldId`、`code`、`message`；必填等规则来自 Schema 的字段声明。
- **重置**：实例方法 `reset()` 清空本地编辑状态并按当前 `modelValue` 重新播种（受控模式下即同步宿主当前值；非受控模式则回到 `defaultValues`），同时清空校验问题。

```ts
const rendererRef = ref<FormRendererHandle>()
const result = await rendererRef.value?.validate()
if (!result?.valid) {
  // 按 result.issues 提示
}
```

## 联动反应

Schema 中以 `reactions` 声明的字段联动（显隐、禁用、赋值等）由渲染器在值变化时自动执行，宿主无需额外接线。声明方式见 [Schema 协议](./schema)。
