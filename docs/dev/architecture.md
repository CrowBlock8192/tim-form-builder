# 包架构

## 四包职责

| 目录 | 包名 | 职责 |
| --- | --- | --- |
| `packages/core` | `@tim-form/form-builder-core` | 协议与核心行为：Schema、校验、迁移、注册表（**无 UI 依赖**） |
| `packages/vue` | `@tim-form/form-builder-vue` | Vue 3 集成层：设计器/渲染器运行时与受控事件 |
| `packages/vue-arco` | `@tim-form/form-builder-vue-arco` | Arco Design 视图与默认组合 |
| `packages/form-builder` | `@tim-form/form-builder` | 根入口：安装即用的 `FormDesigner` / `FormRenderer` 与公共类型 |

## 依赖方向

```text
form-builder-core  ←  form-builder-vue  ←  form-builder-vue-arco  ←  form-builder
     协议/校验/迁移        Vue 运行时              Arco 视图              根入口
```

- `core` 不依赖任何 UI 框架——协议、校验、迁移、注册表全部框架无关，保证 Schema 可被非 Vue 宿主复用。
- `vue` 只依赖 Vue 与 core，不含具体组件库——自定义视图层从这里接入（`defineAdapter`）。
- `vue-arco` 依赖 arco 并提供全套默认视图与适配器（`arcoAdapter`）。
- `form-builder` 只是组合入口，把三者重导出为开箱即用的 API。

## 开发态源码直连

两处开发通道都用 vite alias 把工作区包**直连源码入口**（非 dist 产物）：

- 示例工程：`pnpm --filter @tim-form/example-vue-arco dev:src`（`vite --mode src`）
- 文档站：`pnpm docs:dev`（`.vitepress/config.mts` 的 `vite.resolve.alias`）

改 `packages/**` 即刻热更，无需先构建。消费验证另有口径：`pnpm build` 后由 `pnpm verify:consumption` 按真实安装方式独立校验包入口、类型与样式——两通道各司其职。
