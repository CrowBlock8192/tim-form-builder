# tim-form-builder

表单设计器与渲染器 npm 工程（Vue 3 + Arco Design 首发 monorepo）。

## 环境要求

- Node.js >= 20（开发、构建与 CI）
- pnpm（`packageManager` 字段已固定版本，可用 corepack 启用：`corepack enable`）

## 包结构

| 目录 | 包名 | 说明 |
| --- | --- | --- |
| `packages/core` | `@tim-form/form-builder-core` | 协议与核心行为：Schema、校验、迁移、注册表（无 UI 依赖） |
| `packages/vue` | `@tim-form/form-builder-vue` | Vue 3 集成层：设计器/渲染器运行时与受控事件 |
| `packages/vue-arco` | `@tim-form/form-builder-vue-arco` | Arco Design 视图与默认组合 |
| `packages/form-builder` | `@tim-form/form-builder` | 根入口：安装即用的 `FormDesigner` / `FormRenderer` 与公共类型 |
| `examples/vue-arco` | `@tim-form/example-vue-arco` | 消费示例 |

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm install` | 安装依赖 |
| `pnpm typecheck` | 全仓类型检查（tsc / vue-tsc 逐包串行） |
| `pnpm test` | 运行全部单元与组件测试（Vitest 按包分项目） |
| `pnpm build` | 构建四包产物到各自 `dist/` |
| `pnpm verify:consumption` | 独立包消费验证（前置 `pnpm build`：打包 → 工作区外安装 → 入口/类型/样式/包内容检查） |

## 文档站（本地预览）

项目说明文档基于 VitePress 构建（`docs/`，使用指南与开发文档双分区），本地预览：

```bash
pnpm docs:dev
```

## 版本与发布

四包使用 changesets 以 fixed 组合同版本发布：

```bash
pnpm changeset   # 记录一次变更（交互式选择包与版本档位）
pnpm run version # 消费 changesets：更新版本号与 CHANGELOG（version 与 pnpm 内建命令撞名，须带 run）
pnpm release     # 构建 + 发布（发布前需本机 npm 登录）
```

## 本地运行示例

示例工程 `examples/vue-arco` 有两种运行方式。

**日常迭代（源码热更）**：工作区包别名到源码入口，改 `packages/**` 即刻 HMR，无需先构建：

```bash
pnpm --filter @tim-form/example-vue-arco dev:src
```

**消费验证（真实产物）**：按真实接入方式走包入口解析 `dist/`，与安装后的真实消费一致，运行前需先构建：

```bash
pnpm install
pnpm build
pnpm --filter @tim-form/example-vue-arco dev
```

启动后访问终端提示的地址（默认 http://localhost:5173）。

示例展示 `FormDesigner` / `FormRenderer` 的设计与渲染，配套决议记录见 `docs/plan/`。
