# 环境搭建

## 环境要求

- Node.js >= 20（开发、构建与 CI）
- pnpm（`packageManager` 字段已固定版本，可用 corepack 启用：`corepack enable`）

## 安装

```bash
git clone https://github.com/CrowBlock8192/tim-form-builder.git
cd tim-form-builder
pnpm install
```

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm install` | 安装依赖 |
| `pnpm typecheck` | 全仓类型检查（tsc / vue-tsc 逐包串行） |
| `pnpm test` | 运行全部单元与组件测试（Vitest 按包分项目） |
| `pnpm build` | 构建四包产物到各自 `dist/` |
| `pnpm lint` | ESLint 检查 `packages` 与 `examples` |
| `pnpm verify:consumption` | 独立包消费验证（前置 `pnpm build`：打包 → 工作区外安装 → 入口/类型/样式/包内容检查） |
| `pnpm docs:dev` | 启动文档站（VitePress，端口 5274） |
| `pnpm docs:build` | 构建文档站 |

## 目录速览

```text
tim-form-builder/
├── packages/        # 四包源码（core / vue / vue-arco / form-builder）
├── examples/        # vue-arco 消费示例
├── docs/            # VitePress 文档站 + 内部工作文档
├── scripts/         # 消费验证等工程脚本
└── pnpm-workspace.yaml
```

示例工程的两种运行方式见根仓库 README「本地运行示例」：`dev:src` 源码热更（改包即生效），`dev` 走真实产物（消费验证口径）。
