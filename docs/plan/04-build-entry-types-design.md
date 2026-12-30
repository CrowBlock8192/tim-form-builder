# 步骤 04 构建、入口与类型系统详细设计

> 状态为已收到审阅回复。依据 `E:\Npm Public\tim-form-builder\docs\plan\03-package-architecture-design.md` 和 `E:\Npm Public\tim-form-builder\docs\plan\02-public-protocol-api-design.md`。本稿记录已确认的构建方案。

## 1. 目标与范围

为四个包制定可复现的 ESM 构建、TypeScript 声明、CSS、依赖与导出方案。消费者通过 `@tim-form/form-builder` 使用 Vue 3 + Arco 设计器和渲染器，也可单独使用核心及适配包。

本步骤覆盖工程配置与消费产物设计。步骤 06 负责自动化质量门禁，步骤 07 负责发布流程。当前仅编写设计。

## 2. 前置条件与现状

- 步骤 03 已确认四包结构、pnpm 工作区和统一版本策略。
- 当前仓库主要包含文档，尚无组件工程和构建配置。
- 业务宿主声明 Vue `~3.3.13`、Arco `^2.59.0`、Vite `^4.3.9`，构建配置使用 `es2019`。具体支持范围需结合消费验证确定。
- 首发采用 ESM 和 TypeScript 声明。CJS 与 SSR 的支持条件沿用步骤 02 的决定。

## 3. 构建方案

### 3.1 工具选择

建议使用 pnpm 工作区、Vite 库模式、Vue 插件、TypeScript 和 vue-tsc。核心包使用 Vite 的库构建或独立 TypeScript 编译，建议统一由 Vite 输出 ESM，使用 TypeScript 单独生成声明。Vue 单文件组件通过 Vue 插件编译。工具版本在初始化时选择相互兼容的稳定版本并锁定。

根目录提供 `build`、`typecheck`、`clean` 等脚本。构建按 core、vue、vue-arco、form-builder 的依赖顺序执行。构建消费者包前解析工作区依赖的产物。清理仅针对各包明确的输出目录。

### 3.2 产物结构

每个包输出 `dist/index.js` 和 `dist/index.d.ts`。Vue 包可包含拆分的 ESM 模块及声明文件。含样式的包输出 CSS 文件，主入口提供汇总样式入口。发布内容包括 dist、README、LICENSE 和 package.json。源码及配置保留在仓库。

```text
packages/core/dist/          ESM 与声明
packages/vue/dist/           ESM 与 Vue 声明
packages/vue-arco/dist/      ESM、声明与样式
packages/form-builder/dist/  主入口与样式入口
```

### 3.3 公共导出

主包的拟议 `package.json` 关键字段如下。路径以发布包根目录为准。

```json
{
  "name": "@tim-form/form-builder",
  "type": "module",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" },
    "./style.css": "./dist/style.css"
  },
  "files": ["dist", "README.md", "LICENSE"],
  "sideEffects": ["**/*.css"]
}
```

主包导出 `FormDesigner`、`FormRenderer` 及常用类型和协议函数。使用方显式引入 `@tim-form/form-builder/style.css`，并按 Arco 的接入要求加载其样式。核心包从 `@tim-form/form-builder-core` 导入纯协议函数。Vue 和 Arco 包分别提供高级组合入口。各包的公开导出由入口文件统一维护。

```ts
import { FormDesigner, FormRenderer } from '@tim-form/form-builder'
import type { FormSchema, FormValues } from '@tim-form/form-builder'
import '@tim-form/form-builder/style.css'
```

CSS 汇总时确保主包实际产出 `dist/style.css`，并检查依赖适配器样式的引用顺序。Vue 与 Arco 组件显式导入，避免依赖宿主自动导入插件。默认组件注入 Arco 适配器，公共入口禁止引用未导出的源码路径。

### 3.4 依赖声明

- core 仅声明自身运行所需依赖，保持无 Vue 和 Arco 依赖。
- vue 将 Vue 声明为 peerDependencies，将 core 声明为运行依赖。
- vue-arco 将 Vue 和 Arco 声明为 peerDependencies，将 core 和 vue 声明为运行依赖。
- 主包声明 Vue 和 Arco 的 peerDependencies，以及 vue 和 vue-arco 的运行依赖。直接导出的类型所需包也须能被消费者解析。
- 构建时外部化框架、UI 和工作区包，避免重复打包。其他依赖逐项决定外部化或打包，并检查许可证。
- 内部依赖采用工作区协议，发布时转换为实际版本范围。统一版本策略下优先锁定对应版本，避免跨版本契约不一致。

peer 范围以验证过的版本为准。Vue 3.3 与 Arco 2.59 可作为首轮验证起点，向更高版本扩展需通过兼容性检查。

### 3.5 类型声明

根 TypeScript 配置启用 strict。核心生成 Schema、值、校验和迁移类型声明。Vue 包通过 vue-tsc 生成组件声明，确保 `v-model:schema`、`v-model`、事件、服务和组件实例方法具有类型。主入口重新导出公开类型。

声明输出路径与 ESM 导出一致。消费端可通过 TypeScript 的现代模块解析方式读取声明。检查声明文件中无宿主别名、源码绝对路径和仅开发环境存在的依赖。

### 3.6 样式

组件样式编译为 CSS，使用组件作用域或统一命名空间减少全局影响。Arco 样式由宿主按需引入。设计器样式与渲染器样式可在后续根据消费需求拆分，首发提供统一样式文件。检查 CSS 不被 Tree-shaking 误删，检查变量默认值和暗色主题继承。

### 3.7 环境与版本

Node 使用当前 LTS 作为开发和 CI 工具版本，通过仓库工具配置固定。浏览器目标为 Chrome、Edge、Firefox、Safari 近两年版本。语法目标和浏览器 API 使用范围分别验证。ESM 消费以业务 Vite 项目为主，SSR 暂不承诺支持。

## 4. 接口与类型变更

沿用步骤 02 定义的 `FormSchema`、`FormValues`、`FormServices`、`ValidationResult` 和组件方法。包入口映射成为公共 API 的一部分。具体导出列表由源码入口集中维护，移除导出按破坏性变更处理。

## 5. 文件变更清单

以下路径均位于 `E:\Npm Public\tim-form-builder`。

| 路径 | 计划动作 |
|---|---|
| `package.json`、`pnpm-workspace.yaml`、`pnpm-lock.yaml` | 工作区脚本、工具版本和锁定依赖 |
| `tsconfig.base.json` | 公共类型检查配置 |
| `packages/core/` | 核心入口、构建与声明配置 |
| `packages/vue/` | Vue 入口、库构建与 vue-tsc 配置 |
| `packages/vue-arco/` | 适配器构建、CSS 输出和依赖声明 |
| `packages/form-builder/` | 主入口、样式汇总及导出配置 |
| `examples/vue-arco/` | 消费示例及类型解析检查 |

## 6. 迁移步骤

1. 建立工作区配置及各包元数据，固定工具版本。
2. 配置 core 的 ESM 和声明输出，明确依赖外部化规则。
3. 配置 Vue 单文件组件编译与类型生成，迁移 Arco 样式。
4. 配置主包导出和 CSS 汇总，核对内部包版本转换。
5. 使用独立消费示例从包入口导入组件、类型和样式。
6. 将构建产物和消费验证要求交给步骤 06 纳入 CI。

## 7. 测试计划

计划检查四包导入、类型解析、CSS 加载、依赖外部化及包内容。消费示例覆盖设计器、渲染器和受控事件类型。检查打包后的文件不含宿主别名和重复 Vue。通过打包文件安装验证工作区外的真实消费路径。步骤 06 负责自动化执行与兼容矩阵。

## 8. 验收标准

- 四包均生成可解析的 ESM 和声明文件，主包提供样式入口。
- 消费项目可使用公开入口完成组件导入和类型检查。
- core 可在无 Vue 和 Arco 的环境中独立导入。
- Vue 和 Arco 使用宿主提供的实例，发布包不包含重复框架代码。
- 打包内容包含所需声明和 CSS，内部依赖版本可被消费者解析。

## 9. 风险与回滚

Vue 声明生成可能暴露未导出的内部类型，需通过公共类型入口消除路径依赖。CSS 顺序可能影响宿主主题，需在消费示例核对。工作区软链接可能掩盖缺失文件，需检查实际打包内容。构建失败时保留上一个已验证产物，修正配置后重新生成。发布回退流程由步骤 07 定义。

## 10. 审阅确认

1. 已接受主包显式引入统一 CSS，使用 `@tim-form/form-builder/style.css`。
2. 已接受首发提供根入口和 `style.css`，高级入口通过独立包提供。
3. 已接受从业务使用版本开始验证 Vue 和 Arco 的 peer 范围，最终支持范围依据验证结果公布。

## 11. 实施记录与决议（步骤 04 落地）

| # | 决议 | 说明 |
|---|---|---|
| A1 | 工具链：Vite 8（rolldown 内核）+ `@vitejs/plugin-vue` + `vite-plugin-dts`（unplugin-dts 引擎，`bundleTypes` 依赖 `@microsoft/api-extractor`）+ `vue-tsc` | 版本锁定在根 `package.json`；pnpm 脚本运行时根 `node_modules/.bin` 在 PATH，各包无需重复声明构建工具依赖 |
| A2 | 四包统一 `build: vite build`：单文件 ESM（`formats: ['es']`，产物 `dist/index.js`）、`minify: false`、`sourcemap: true`、`target: es2020` | 替换步骤 03 的 `tsc` 直出临时方案（决议 A8 的兑现） |
| A3 | 声明打包：`vite-plugin-dts` `bundleTypes: true` 输出合并后的 `dist/index.d.ts`；`tsconfig.build.json` 改为 `emitDeclarationOnly` | 与 `@tim-tunnel/core` 产物形态一致；合并声明不暴露内部文件路径 |
| A4 | 外部化：`vue`、`@arco-design/web-vue`、`@tim-form/form-builder-*` 一律以正则外部化，不打包进产物 | 验证结果：core 产物零导入；vue-arco 仅引 `@tim-form/form-builder-vue`；无重复 Vue |
| A5 | 样式入口：Vite 库模式 CSS 入口 + `cssCodeSplit: true` 产出 `dist/style.css`（vue-arco 与主包）；主包经 `@import "@tim-form/form-builder-vue-arco/style.css"` 汇总，Vite 沿 exports 路径内联 | 消费方仍只需 `@tim-form/form-builder/style.css`；样式实现随源码迁移阶段拆分进各包 |
| A6 | CSS 入口与声明打包的坑：unplugin-dts 会为 CSS 入口写一个空 `style.d.ts` 并据此跳过该入口的声明打包；用 `beforeWriteFile` 拦截会使跳过失效，api-extractor 报"mainEntryPointFilePath 不存在"。改为 `afterBuild` 清理 `dist/style.d.ts` | 曾致构建失败；两种钩子行为已核实 unplugin-dts 1.1.2 源码 |
| A7 | `typecheck`：vue / vue-arco / example 用 `vue-tsc --noEmit`，core / form-builder 用 `tsc --noEmit` | vue-tsc 覆盖 SFC；主包为纯 TS 转发无需 vue-tsc |
| A8 | 消费示例 `examples/vue-arco`：独立 `tsconfig.json`（不继承根 base，避免 paths 指向源码），强制经 `exports` 解析各包 `dist`；示例自身 `vite build` + `vue-tsc` 作为可消费性验证 | 示例验证：公共入口导入组件导出、类型、`style.css`；构建产物含 Arco 样式（约 397 KB）证明链路完整 |
| A9 | 构建顺序由 pnpm 拓扑排序保证（根脚本 `pnpm -r --workspace-concurrency=1`），无需手写编排 | core → vue → vue-arco → form-builder → example |

已落地：四包 Vite 库模式构建与合并声明；vue-arco / 主包样式入口与汇总；`examples/vue-arco` 消费示例。全量验证通过：`pnpm build`（含示例构建）、`pnpm typecheck` 六项目全绿；产物外部化与声明引用已抽查。待实现：真实组件样式（随源码迁移阶段进 `vue-arco/src`，主包汇总自动跟随）、步骤 06 将 `examples/vue-arco` 构建纳入 CI。
