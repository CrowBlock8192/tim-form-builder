# 步骤 03 包架构与代码分层详细设计

> 状态为已收到审阅回复。依据 `E:\Npm Public\tim-form-builder\docs\plan\00-migration-outline.md` 和 `E:\Npm Public\tim-form-builder\docs\plan\02-public-protocol-api-design.md`。本稿确定目录、依赖方向和迁移路线，实际源码迁移在设计确认后实施。

> 步骤 02 审阅补充。复杂联动本版预留协议和注册位置，执行器由独立任务实现。下文联动执行与验证内容按该独立任务安排，包结构保留扩展接口。

## 1. 目标与范围

在 `E:\Npm Public\tim-form-builder` 建立可维护的 npm 组件工程。首发 Vue 3 + Arco Design，包含设计器、渲染器和上传。复杂联动预留协议与注册位置，由独立任务实现。业务项目通过 `@tim-form/form-builder` 使用组件。后续支持 Vue 3 + Element Plus 和 React + Ant Design。

本步骤确定包边界、代码归属、运行时依赖和迁移顺序。步骤 04 负责构建、导出映射和类型产物的具体配置，步骤 05 负责适配验证。

## 2. 前置条件与现状

- 已确定公共 Schema、受控更新方向、值管理与服务注入契约，详见步骤 02。该步骤的待确认项仍需结合业务验收校准。
- 现有代码位于 `E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui\src\components\FormBuilder`。入口为 `FormDesign.vue` 和 `FormRender.vue`。
- 源码通过 `@/utils`、`@/locale`、`@/api/common`、`@/utils/auth` 使用宿主能力。Arco 表单、字段、布局和样式直接写在组件内。
- 业务项目声明 Vue `~3.3.13`、Arco `^2.59.0`、Vite `^4.3.9` 和 vuedraggable `^4.1.0`。最终支持范围需核对锁定版本和消费验证。
- 本仓库以 ESM 和 TypeScript 声明为首发目标。Node 用于开发及发布工具，暂不承诺 SSR。

## 3. 架构方案

### 3.1 包边界

建议使用工作区管理源码，按功能边界拆成以下包。包名为拟议值，主入口已确定为 `@tim-form/form-builder`。

| 包 | 职责 | 依赖 |
|---|---|---|
| `@tim-form/form-builder-core` | Schema 类型、结构检查、迁移、规则语义、联动执行模型、注册元数据 | 不依赖框架和 UI |
| `@tim-form/form-builder-vue` | Vue 设计器、渲染器、状态桥接、视图注册接口 | core、Vue |
| `@tim-form/form-builder-vue-arco` | Arco 字段和布局适配、属性编辑控件、上传视图、样式 | core、Vue 集成接口、Vue、Arco |
| `@tim-form/form-builder` | 首发便捷入口，组合 Vue 视图和 Arco 适配器，导出常用组件与类型 | Vue 集成包、Arco 适配包 |

主入口默认提供已注册 Arco 的设计器和渲染器。高级使用方可直接使用 Vue 集成包和适配器包进行自定义组合。Vue 与 Arco 由消费项目提供，相关包声明匹配的 peerDependencies。内部包使用同一发布版本策略，避免接口版本错配。

后续 Element Plus 使用独立的 Vue 适配包，React 使用独立集成包与 Ant Design 适配包。主入口的默认 Arco 行为保持稳定。跨框架消费者可直接引用核心协议或对应框架入口。

### 3.2 依赖方向

```mermaid
flowchart TD
  Main[主入口] --> Vue[Vue 集成]
  Main --> Arco[Vue Arco 适配]
  Arco --> Vue
  Arco --> Core[核心协议]
  Vue --> Core
  Element[后续 Element Plus 适配] --> Vue
  React[后续 React 集成] --> Core
  Ant[后续 React Ant Design 适配] --> React
```

Vue 集成包仅依赖适配接口。主入口负责把 Arco 实现注入 Vue 组件，Vue 集成包不反向导入 Arco 包。适配器可依赖 Vue 包导出的注册接口。框架与 UI 依赖由应用提供，防止重复加载 Vue 实例。

### 3.3 目录规划

```text
E:\Npm Public\tim-form-builder\
  packages/
    core/src/
      schema/           类型、结构检查、版本
      migration/        旧格式迁移
      validation/       通用规则
      reactions/        依赖分析与联动状态
      registry/         字段元数据
      index.ts
    vue/src/
      designer/         画布、工具栏、属性面板容器
      renderer/         字段与布局渲染
      composables/      Vue 状态与生命周期桥接
      adapters/         视图适配接口
      index.ts
    vue-arco/src/
      fields/           字段视图
      layouts/          栅格和标签页
      editors/          属性编辑组件
      styles/           样式与变量
      index.ts
    form-builder/src/
      index.ts          默认注册与公共组件入口
  examples/vue-arco/    消费示例
  docs/analyze/         审计与协议资料
  docs/plan/            设计文档
```

目录为目标结构。工作区工具可优先采用 pnpm，结合现有业务项目使用的 pnpm 和参考项目 `E:\Npm Public\tunnel-template` 的工作区组织方式。锁文件由仓库维护。构建工具配置留到步骤 04。

### 3.4 各层职责

- core 保存纯数据契约与确定性逻辑。浏览器 File、AbortSignal、Vue 响应式对象和 UI 组件归入框架或服务边界。联动核心接收值快照，输出状态变更与服务请求描述。
- vue 保存组件生命周期、选择状态、拖放、撤销历史、受控事件和服务调用。通过注册表加载字段视图和属性面板。
- vue-arco 实现 Arco 表单项、字段控件、布局、属性编辑器和样式。使用显式导入，减少对宿主自动导入插件的依赖。
- 主入口提供默认注册、组件导出和常用类型。消费者可以单独导入设计器或渲染器，样式加载方式由步骤 04 定稿。

## 4. 源码迁移设计

| 现有位置 | 目标归属 | 处理方式 |
|---|---|---|
| `FormDesign.vue` | vue/designer | 拆出受控 Schema 入口，注入视图注册表 |
| `FormRender.vue` | vue/renderer | 拆出值管理、校验调用和服务生命周期 |
| `components/design-panel/` | vue/designer 与 vue-arco | 画布行为放 Vue，Arco 栅格和标签视图放适配层 |
| `components/widgets-panel/` | core/registry 与 vue/designer | 字段元数据与默认配置进入注册表，面板交互留在 Vue |
| `components/attribute-panel/` | vue/designer 与 vue-arco/editors | 面板容器归 Vue，Arco 表单编辑控件归适配器 |
| `components/widget-renderer/` | vue/renderer 与 vue-arco | 字段分派归 Vue，具体控件及 Arco 表单项归适配器 |
| `hooks/context.js`、`hooks/widgets.js` | vue/composables 与 core | Vue 注入留在 Vue，树操作和 ID 规则提取至核心 |
| `hooks/data-source.js` | core 与 vue/composables | 数据源描述归核心，异步调用与取消归运行时 |
| `utils/constants.js`、`utils/serialize.js` | core/schema、migration | 拆分协议常量和迁移逻辑，业务提交格式保留为可选转换 |
| `utils/method.js`、上传组件 | vue-arco 与服务注入 | 替换宿主请求、登录态和固定删除地址 |
| `styles/index.scss` | vue-arco/styles 与 vue 样式 | 按组件归属拆分，移除宿主全局样式依赖 |

以上为迁移映射，具体文件需结合逐项审计调整。宿主 UID、剪贴板和国际化调用分别迁入独立工具或服务接口。字段注册中已有动作配置须按步骤 02 的迁移规则处理。

## 5. 接口与类型边界

核心公开 `FormSchema`、`FormValues`、`SchemaIssue`、`MigrationResult`、规则与联动类型及纯函数。Vue 包公开 `FormDesigner`、`FormRenderer`、视图注册接口和相关类型。Arco 包公开适配器工厂及默认注册项。主入口重新导出常用 API。

```ts
import { FormDesigner, FormRenderer } from '@tim-form/form-builder'
import type { FormSchema, FormValues } from '@tim-form/form-builder'
```

组件通过 `update:schema` 和 `update:modelValue` 传递变更。上传和数据源通过 `FormServices` 注入。框架视图注册允许替换单个字段组件，重复注册需明确指定覆盖。核心 Schema 只保存可序列化配置。

入口示例为拟议接口。步骤 04 确认具体导出映射和样式入口，避免消费方依赖内部文件路径。

## 6. 实施与迁移顺序

1. 在本仓库建立工作区和包目录，确定包依赖图与版本管理方式。
2. 提取 Schema 类型、纯树操作、校验和迁移逻辑，使用脱敏旧样例核对语义。
3. 建立 Vue 状态桥接、设计器与渲染器入口，替换原地修改和宿主注入。
4. 迁移 Arco 控件、布局和属性编辑器，逐项核对现有字段能力。
5. 接入上传服务并完成上传独立任务。预留联动执行器注册位置，实际执行能力由独立任务交付。
6. 组合主入口，准备消费示例，交由步骤 04 完成构建和类型产物。

迁移期间业务仓库继续使用现有组件。新包通过消费示例及兼容验证后，业务方再切换 npm 依赖并保留回退版本。

## 7. 文件变更清单

计划新增 `E:\Npm Public\tim-form-builder\packages\core`、`E:\Npm Public\tim-form-builder\packages\vue`、`E:\Npm Public\tim-form-builder\packages\vue-arco` 和 `E:\Npm Public\tim-form-builder\packages\form-builder`。各包包含源码入口及包元数据。

计划新增 `E:\Npm Public\tim-form-builder\examples\vue-arco`、工作区配置和锁文件。现有业务仓库源码由维护者确认迁移范围后复制并保留来源记录。构建、CI 和发布配置分别由步骤 04、06、07 定稿。

## 8. 测试计划

- 核心包可在无 Vue、Arco 的环境中导入，Schema 迁移和联动结果可独立验证。
- Vue 与 Arco 组合覆盖设计、渲染、校验、默认值、嵌套和受控更新。
- 验证上传取消、失败、删除与异步联动乱序，检查宿主服务替换能力。
- 检查依赖图无循环，主入口和高级入口共享同一注册契约。
- 使用同一 Schema 验证适配器替换的边界，后续以 Element Plus 和 React 验证协议复用。

## 9. 验收标准

- 包职责、导出边界和依赖方向可通过目录及依赖声明核对。
- 核心源码无 Vue、Arco 和宿主别名依赖。
- Vue 集成通过接口获取 UI 视图，Arco 适配层不引用业务仓库。
- 原有常用字段、嵌套、上传和联动均有明确迁移归属。
- 业务应用可通过主入口使用默认组合，扩展方可通过适配接口替换视图。

## 10. 风险与回滚

包拆分增加版本协同成本。建议使用统一版本管理，发布前验证内部依赖版本。主入口引入默认 Arco，核心消费者应使用独立核心入口。

现有组件依赖全局样式、翻译和自动导入，迁移后可能出现样式或组件缺失。通过独立示例和显式依赖核对。旧 Schema 迁移保留原始备份。业务切换失败时恢复原组件入口或锁回已验证的 npm 版本。

## 11. 审阅回复与协议示例

1. 已接受核心、Vue、Arco 和主入口四个包的拆分。
2. 已接受 pnpm 工作区和统一版本发布策略。
3. 已确认 Element Plus 与 React 适配包在后续版本交付。
4. 隐藏和禁用的默认行为已在步骤 02 回复中接受。建议在公共协议冻结时确认业务例外，时间点应早于相关功能实现。整体开发计划可继续推进。

### 11.1 隐藏字段保留值

例如申请表先选择“有发票”，填写税号 `913...`，随后改选“无发票”。税号字段隐藏后保留已填值，提交时隐藏字段不参与校验。如果用户再次选择“有发票”，原税号可恢复显示。

如果业务要求无发票时彻底清除税号，可为该场景配置显式清值动作。清值动作由独立联动任务实现，需确认提交数据是否也应移除该键。

### 11.2 禁用字段参与校验

例如审批详情中“申请编号”为禁用且必填。系统已填入编号时，校验通过；若编号为空，按默认规则校验失败。若某个流程允许编号稍后生成，应由业务明确配置该字段在此阶段不参与校验或调整必填规则。

### 11.3 何时确认例外

建议在步骤 02 的协议冻结前确认默认语义及已知例外。当前默认值已经接受，可以开展后续架构和构建设计。发现新的业务例外时，在实现前补充协议与验收场景。全项目计划冻结时汇总这些决定即可。

## 12. 实施记录与决议（步骤 03 骨架落地）

| # | 决议 | 说明 |
|---|---|---|
| A1 | 工作区：pnpm 12 + `pnpm-workspace.yaml`（`packages/*`、`examples/*`），根 `engines.node >=20`、`packageManager` 固定 | 版本依据 `docs/analyze/form-builder-compatibility.md` §6 |
| A2 | 统一版本：Changesets `fixed` 组覆盖四个包，`access: public` | 步骤 03 §11 第 2 条 |
| A3 | `vuedraggable ^4.1.0` 作为 `@tim-form/form-builder-vue` 的 `dependencies` | 审计 D1；设计器专属，随 Vue 集成包发布 |
| A4 | peer 范围：`vue >=3.3.0`、`@arco-design/web-vue >=2.59.0`；devDependencies 固定 `vue ~3.3.13`、`arco ~2.59.0` 与宿主一致 | 兼容性文档 §2 |
| A5 | core 的 `tsconfig` 仅 `lib: ES2020`、`types: []`，编译期强制"核心无 Vue / Arco / DOM" | 验收标准第 2 条的可执行形式 |
| A6 | 包内相对导入一律带 `.js` 扩展名 | ESM-only 产物可被 Node 直接执行与测试；Bundler 解析同样兼容 |
| A7 | 开发期类型检查通过根 `tsconfig.base.json` 的 `paths` 直接引用各包 `src`；`tsconfig.build.json` 清空 `paths`，经 `exports` 解析到各包 `dist` | 无需先构建即可跨包类型检查；构建按拓扑顺序 `--workspace-concurrency=1` |
| A8 | `tsc` 直出为临时构建方案，正式打包器（vite lib / vite-plugin-dts）与样式入口由步骤 04 定稿 | 产物结构目标与 `@tim-tunnel/core` 一致 |
| A9 | `examples/vue-arco` 延后到步骤 04 随构建配置一起建立 | 示例依赖可消费的产物 |
| A10 | `migrateSchema()` 落在 `core/migration/`，入口增加 `MigrateOptions { registry, declaredNamespaces }`；实现中对迁移规范的 8 处修正记录于 `docs/analyze/form-builder-migration-spec.md` §8 | 对照旧版源码（`config.required`、`config.trigger` 为数组等）与幂等性验证结果 |

已落地：四个包骨架与元数据；`core` 的协议类型（`schema/types.ts`）、问题码（`schema/issues.ts`）、结构校验 `validateSchema()`（`schema/validate.ts`，已对三份迁移样例验证为零问题）、协议注册表与 `createNode` / `cloneNodeWithNewIds` / `collectFields`（`registry/`）、旧协议迁移 `migrateSchema()`（`migration/`：`migrate.ts` 流程与节点/布局、`props.ts` 按类型 `config → props` 与数据源、`rules.ts` 规则/选项/默认值、`codes.ts` 问题码与工具；三份迁移样例逐字节一致、幂等，另以 40 余个边界用例验证）；`vue` 的视图适配接口 `defineAdapter`；`vue-arco` 与主入口的命名空间声明与重导出。待实现：Vue 设计器/渲染器、Arco 视图；迁移用例转为正式测试随步骤 06 落地。
