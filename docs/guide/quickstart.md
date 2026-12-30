# 快速上手

从安装到渲染出第一个可校验的表单，只需要三步。

## 安装

```bash
pnpm add @tim-form/form-builder
```

peer 依赖 `vue`（>=3.3 <4）与 `@arco-design/web-vue`（>=2.59 <3）需由宿主工程提供，详见[安装](./installation)。

## 注册

在应用入口全局注册 Arco 并引入两份样式（与 `examples/vue-arco/src/main.ts` 一致）：

```ts
import { createApp } from 'vue'
import ArcoVue from '@arco-design/web-vue'
import App from './App.vue'

// Arco 样式按其接入要求由宿主引入；表单库样式从主入口的汇总样式引入
import '@arco-design/web-vue/dist/arco.css'
import '@tim-form/form-builder/style.css'

createApp(App).use(ArcoVue).mount('#app')
```

## 声明 Schema

表单的全部内容由一份 JSON Schema 描述：

```json
{
  "schemaVersion": 1,
  "form": { "layout": "vertical", "size": "medium", "labelAlign": "left" },
  "nodes": [
    { "kind": "field", "id": "name", "type": "input", "label": "姓名", "required": true },
    { "kind": "field", "id": "age", "type": "input-number", "label": "年龄" }
  ]
}
```

- `schemaVersion: 1` —— 协议版本号，升级时据此迁移。
- `form` —— 表单级配置：布局方式、尺寸、标签对齐。
- `nodes` —— 节点数组。每个节点 `kind: 'field'` 声明为字段，`type` 选择控件类型，`label` 是显示标签，`required: true` 开启必填校验。

## 渲染与取值

`FormRenderer` 接收 `schema`，通过 `v-model:model-value` 受控取值；实例方法 `validate()` 触发整表校验，`reset()` 重置。下面的 demo 可以直接操作：

<DemoQuickstart />

<script setup>
import DemoQuickstart from './demos/DemoQuickstart.vue'
</script>

## 下一步

- [设计器](./designer)：在画布上拖拽生成上面的 Schema，支持撤销重做与导入导出。
- [渲染器](./renderer)：数据回显、受控取值、联动反应的完整说明。
