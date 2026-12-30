# 安装

## 安装根包

```bash
pnpm add @tim-form/form-builder
```

peer 依赖由宿主工程提供：

- `vue`：`>=3.3.0 <4.0.0`
- `@arco-design/web-vue`：`>=2.59.0 <3.0.0`

## 引入样式与注册

在应用入口全局注册 Arco，并引入两份样式（Arco 基础样式 + 表单库汇总样式）：

```ts
import { createApp } from 'vue'
import ArcoVue from '@arco-design/web-vue'
import App from './App.vue'

// Arco 样式按其接入要求由宿主引入；表单库样式从主入口的汇总样式引入
import '@arco-design/web-vue/dist/arco.css'
import '@tim-form/form-builder/style.css'

createApp(App).use(ArcoVue).mount('#app')
```

## 按需选包

多数场景装根包即可。需要分层接入时（如自建视图层或只用协议层）：

| 方式 | 安装 | 适用 |
| --- | --- | --- |
| 默认组合 | `@tim-form/form-builder` | 直接使用 Arco 视图的设计器与渲染器（推荐） |
| 分层接入 | `core` + `vue` + `vue-arco` 按需组合 | 自定义适配层、协议级集成、非 Arco 视图自研 |

分层接入的适配器定义见根入口导出的 `defineAdapter` 与 `arcoAdapter`（可作参考实现）。
