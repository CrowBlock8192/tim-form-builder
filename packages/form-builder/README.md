# @tim-form/form-builder

默认组合入口（Vue 3 + Arco Design）：安装即用的 `FormDesigner` / `FormRenderer` 与公共类型、协议工具的统一转发。

## 安装

```bash
pnpm add @tim-form/form-builder
```

peer 依赖：`vue >= 3.3 < 4`、`@arco-design/web-vue >= 2.59.0 < 3`。

## 快速开始

```ts
// main.ts：注册 Arco 组件并引入样式
import ArcoVue from '@arco-design/web-vue'
import '@tim-form/form-builder-vue-arco/style.css'
app.use(ArcoVue)
```

```vue
<script setup lang="ts">
import { FormDesigner, FormRenderer, type FormSchema } from '@tim-form/form-builder'
const schema = defineModel<FormSchema>('schema')
</script>

<template>
  <FormDesigner v-model:schema="schema" />
  <FormRenderer v-model:model-value="values" :schema="schema" />
</template>
```

`validateSchema` / `createNode` / `SchemaIssueCode` 等协议工具与类型由本包统一转发，无需直接依赖子包。

## License

MIT
