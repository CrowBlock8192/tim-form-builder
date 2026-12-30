# 设计器

`FormDesigner` 提供完整的表单搭建界面，通过 `v-model:schema` 与宿主受控同步。

## 最简用法

一行组件即可得到三栏式设计器（左侧组件面板 / 中间画布 / 右侧属性面板），试试在画布上拖入控件、修改属性，再点「取当前 Schema」查看产出：

<DemoDesigner />

<script setup>
import DemoDesigner from './demos/DemoDesigner.vue'
</script>

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { FormDesigner, type FormSchema } from '@tim-form/form-builder'

const schema = ref<FormSchema>(initialSchema)
</script>

<template>
  <FormDesigner v-model:schema="schema" />
</template>
```

## 界面导览

- **组件面板**：全部内置节点（字段 / 展示 / 布局三类）按分类陈列，拖入或点选添加到画布。
- **画布**：所见即所得地呈现表单结构，支持选中、排序、复制、删除节点。
- **属性面板**：编辑选中节点的字段属性（标签、必填、默认值、选项数据源、校验规则、联动反应等）与表单级配置。

## Schema 进出

- **受控同步**：`v-model:schema` 双向绑定——设计器内任何改动都会回写，宿主也可以从外部整体替换 Schema。
- **导入**：`designerRef.value.importSchema(raw)` 接入一份 JSON 字符串，返回 `{ ok, issues }` 供宿主提示。
- **导出**：`designerRef.value.getSchema()` 取当前 Schema 深拷贝（JSON 安全，可直接序列化存库）。
- **结构校验**：`designerRef.value.validateSchema()` 返回 `SchemaIssue[]`，导入前后均可自查。

## 撤销重做

`undo()` / `redo()` 暴露在实例 handle 上，可在自定义工具栏中接线；设计器自带工具栏已内置同款按钮。上方 demo 可实际操作：拖入控件后点「撤销」回退。

> **宿主注意事项**：请以 `shallowRef` 持有 Schema 再经 `v-model:schema` 接入。若使用深响应式的 `ref(...)`，回传给设计器的是代理对象，与设计器内部快照的对象身份不一致，会导致撤销历史在每次回传后被重置（撤销表现为无效）。
