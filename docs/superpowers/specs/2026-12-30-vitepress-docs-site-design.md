# VitePress 项目文档站设计（guide 使用教学 + dev 开发规范）

**日期:** 2026-12-30
**范围:** `docs/`（VitePress 站点）、`pnpm-workspace.yaml`、根 `package.json`、根 `README.md`（文档站本地预览入口小节）、`packages/**`（仅注释级文档路径指针随 analyze 迁移更新）
**状态:** 结构已确认（方案 A：VitePress 占据 docs/，两角色分区）
**参考:** `E:\Npm Public\tunnel-template\docs`（已验证的同构模式）

## 意图

为刚发 1.0.0 的四包 npm 工程建正式文档站，替代 README 独力承担用户文档的现状。两类读者：

- **使用人员**（`guide/`）：教学向——能做什么、怎么装、怎么用设计器/渲染器、Schema 协议，关键页面嵌可交互 demo；
- **开发人员**（`dev/`）：规范向——环境搭建、包架构、开发规范（分支/提交）、测试门禁、发布规范（changesets）。

现有 `docs/` 内部工作文档不丢失：留仓库原位，按目录决定是否发布为站点页面。

## 目标

- `docs/` 建为 workspace 包 `@tim-form/docs`（private，不发布），`pnpm-workspace.yaml` 增加 `docs` 条目；根 `package.json` 加 `docs:dev` / `docs:build` / `docs:preview` 便捷脚本（`pnpm --filter @tim-form/docs …`）；根 README 增补「文档站（本地预览）」小节指向 `pnpm docs:dev`。docs 无 typecheck/lint/test 脚本，`pnpm typecheck` / `pnpm lint` / `pnpm test` 语义不变；`pnpm build`（`pnpm -r build`）将包含 docs 构建，可接受（源码 alias 方式不依赖包产物，无构建顺序问题）。
- VitePress `^1.6.4`（对齐参考站已验证版本），`lang: zh-CN`，本地搜索（中文翻译）、`lastUpdated`、`outline: [2, 3]`、中文 UI 文案、页脚/上一篇下一篇等主题配置平移参考站模式。
- 顶部导航三入口：首页 / 使用指南（guide/）/ 开发文档（dev/），侧边栏按 `/guide/`、`/dev/` 路径前缀双轨切换。
- guide 页面骨架（已确认）：`introduction` / `installation` / `quickstart` / `designer` / `renderer` / `schema` / `fields`。quickstart 嵌渲染器 demo；designer 嵌完整可操作设计器；renderer 演示数据回显与提交取值；fields 内置字段组件逐个可预览；schema 含栅格与标签嵌套数据样例（收编 `add-info/`）。
- dev 页面骨架（已确认）：`setup`（环境与常用命令）/ `architecture`（四包分工与依赖方向）/ `dev-standard`（分支命名与提交规范，收编 `docs/rules/code-commit-standard.md`）/ `testing`（typecheck / vitest / verify:consumption 质量门禁）/ `release`（changesets 组合发版流程）。
- 嵌 demo 技术方案（镜像 `examples/vue-arco` 的 src 模式）：
  - docs 依赖 `@tim-form/form-builder: workspace:*` + `@arco-design/web-vue ~2.59.0` + `vue ~3.5.x` + `sass`（现场编译包源码 scss）；vue 取 3.5 是 vitepress 1.6.4 的硬依赖范围（^3.5.13），且在四包 peer `>=3.3 <4` 内；示例工程 `~3.3.13` 钉版不动，继续守护最低消费线；
  - vite alias 正则锚定四包名 → `packages/*/src/index.ts`，样式子路径单列（form-builder `src/style.css`、vue-arco `src/style.scss`），`server.fs.allow` 放行仓库根；
  - `dedupe: ['vue', '@arco-design/web-vue']`；`ssr.noExternal` 收录四包与 arco，保 SSG 构建通过；浏览器侧 demo 组件以 `<ClientOnly>` 包裹；
  - 自定义 theme（`.vitepress/theme/index.ts`）：注册 arco 与表单组件、引入样式。
- 现有目录处置：
  - `plan/`、`prompt/`、`superpowers/` 留仓库原位，`srcExclude` 排除出站点（AI 工作记录不对外）；
  - `analyze/*.md` 迁入 `dev/reference/` 随站发布（开发参考资料）；`fixtures/` 留守原位——包源码与测试直接 import 其 JSON，随迁是红线；md 内相对引用路径随迁修正；同步更新包源码注释中约 12 处「契约/规范：`docs/analyze/xxx.md`」路径指针（core/vue/vue-arco 三包，仅注释级 diff，无逻辑改动）；
  - `rules/code-commit-standard.md` 内容收编进 `dev-standard.md` 后原目录删除（删前查引用）；
  - `add-info/` 样例收编进 guide schema 章节后删除；空目录 `example/`、`explan/` 删除。
- 部署预留：`DOCS_BASE` 环境变量 + `normalizeBase()` 平移参考站实现；本次不部署。

## 非目标

- 不做英文版 / i18n。
- 不做多版本文档站（四包 fixed 同版本发布，文档始终跟最新）。
- 本次不实际部署上线，只保证本地 dev 可跑、`docs:build` 可过。
- `analyze/` 文档迁入时原样搬运，不重写内容。

## 反目标

- AI 工作记录（`prompt/`、`superpowers/`、`plan/` 类内容）出现在站点页面中。
- 站点引入改变主工程脚本语义（typecheck/lint/test 行为必须与今日一致）。

## 约束

- Node >= 20、pnpm workspace；`@arco-design/web-vue ~2.59.0` 与 `examples/vue-arco` 对齐；docs 侧 `vue ~3.5.x`（peer 范围内、vitepress 1.6.4 要求），示例工程钉版不动。
- 站点内容中文；`docs/superpowers/`（specs/plans）原位不动，仍是工作文档存放处。

## 方案取舍

- **A（选定）VitePress 占据 docs/**：与参考站同构，guide/dev 分层，内部文档 srcExclude 或迁入，仓库单一文档入口。
- **B（弃）独立 website/ 包**：现有 docs/ 不动，最省事，但仓库长期存在两处"文档"目录，职责混乱。
- demo 依赖：**源码 alias（选定）** vs 依赖 dist 产物（弃——改包需先构建才能更新文档 demo，迭代慢，且丢失 HMR）。
- docs 侧 vue 版本：**`~3.5.x`（选定）** vs 钉 `~3.3.13`（弃——vitepress 1.6.4 dependencies 硬含 `vue ^3.5.13`，dedupe 会把外壳一并压到 3.3，跑出官方支持范围）；防双实例由 dedupe 保证，与版本号无关。

## 留给实现者

- `.vitepress/config.mts` 侧边栏文案与页面顺序微调；站点 title/description 定稿（暂定 title「TIM FormBuilder」，description 取根 package.json 描述）。
- theme/index.ts 的 arco 全局注册与样式引入顺序（arco.css → 包 style.css）。
- guide 各页 demo 组件编写与教学文案：事实来源为 packages 源码与导出类型、`examples/vue-arco`、`docs/analyze/form-builder-schema-spec.md` 等现有分析文档。
- `rules/`、`add-info/` 删除前的全仓引用检查；`analyze/` 迁移时 `docs/superpowers/` 的 specs/plans 旧路径引用检查（包源码注释指针已在本次范围内一并更新）。
- srcExclude 覆盖 `plan/*.html`、`prompt/*.txt` 等非 md 资产的页面化排除；`analyze/*.md` 已验证无 Vue 模板插值与相对 md 链接，SSG 风险低。
- dev server 端口（避开示例工程的 5173）。
- `.gitignore` 增补 VitePress cache 与 dist 产物路径。

## 评审已验证为真（无需再查）

- eslint 现只扫 `packages examples`，docs 不需入 lint 配置。
- changesets fixed 组显式列四包，私有 `@tim-form/docs` 不进发布，无需改 changeset 配置。
- 四包均为 1.0.0；peer 范围 `vue >=3.3 <4`、`@arco-design/web-vue >=2.59 <3` 与示例工程钉版吻合。
