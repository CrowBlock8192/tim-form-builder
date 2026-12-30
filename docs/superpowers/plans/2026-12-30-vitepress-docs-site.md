# VitePress 文档站实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `docs/` 建 VitePress 双角色文档站（guide 使用教学含嵌 demo + dev 开发规范），内部文档按目录处置，不破坏主工程脚本语义。

**Architecture:** docs 建为私有 workspace 包 `@tim-form/docs`；VitePress 自定义 theme 全局注册 Arco；demo 以 `.vue` 组件放 `docs/guide/demos/`，经 vite alias 直连包源码（镜像 `examples/vue-arco` 的 src 模式），全部包 `<ClientOnly>`；站点配置分任务增量补全 nav/sidebar（`ignoreDeadLinks: false`，禁止指向未建页面）。

**Tech Stack:** vitepress ^1.6.4、vue ~3.5.13（docs 侧）、@arco-design/web-vue ~2.59.0、sass ^2.3.0、pnpm workspace。

**Spec:** `docs/superpowers/specs/2026-12-30-vitepress-docs-site-design.md`

## Global Constraints

- Node >= 20；包管理器 pnpm（`packageManager` 已固定）。
- docs 侧 `vue ~3.5.13`（vitepress 1.6.4 硬依赖 ^3.5.13；四包 peer `>=3.3 <4` 包含之）；`examples/vue-arco` 的 `~3.3.13` 钉版**不动**。
- `@arco-design/web-vue ~2.59.0`、`vitepress ^1.6.4`、`sass ^2.3.0`。
- `@tim-form/docs` 为 private 包，不发布；changesets fixed 组不改。
- 站点内容中文（`lang: 'zh-CN'`）；AI/内部工作记录（`plan/`、`prompt/`、`superpowers/`、`analyze/`）不得成为站点页面。
- `pnpm typecheck` / `pnpm lint` / `pnpm test` 行为与今日一致（docs 不含这些脚本）；`pnpm build` 将额外构建 docs，属预期。
- 提交信息 `<type>(<scope>): <中文 ≤72 字符，无句号>`；基建 scope 用 `docs-site`，analyze 迁移 scope 用 `docs`。当前分支 main，直接提交（仓库既有做法）。
- 已验证事实（执行者无需重查）：eslint 只扫 `packages examples`，无需改 eslint 配置；changesets fixed 组显式列四包，私有 docs 包不影响；`docs/analyze/fixtures/` 被 `packages/core/src/migration/migrate.test.ts:3-8` 与 `examples/vue-arco/src/App.vue:15` 直接 import，**fixtures 一切不动**。

## Review Focus

spec 隐含但单靠任务验证覆盖不住、最咬人的五类输入（每条已落到所属任务的验证步骤）：

1. **`DOCS_BASE` 子路径构建**——设 `DOCS_BASE=form-docs` 后 build，期望 dist 内 index.html 资源引用带 `/form-docs/` 前缀 → Task 1 验证步骤。
2. **SSG 触浏览器 API**——arco/表单组件在 Node 侧渲染会炸 → 每个 demo 任务都有 `pnpm docs:build` 必过步骤；build 失败且栈指向 demo 组件 = 漏包 `<ClientOnly>`。
3. **vue 双实例**——dedupe 缺失时 demo 无响应/控制台多实例警告 → Task 2 配 `dedupe: ['vue', '@arco-design/web-vue']` 并在 dev 抽查交互。
4. **死链**——`ignoreDeadLinks: false`，sidebar/nav 指向未建页面即 build 失败 → 每个补 sidebar/nav 的任务以 build 过为验收。
5. **analyze 迁移漏改指针**——包源码 9 处注释指针指向旧路径成死链 → Task 9 以 `grep -rn "docs/analyze" packages/ | grep -v fixtures` 为空为验收（fixtures 路径应保留）。

---

### Task 1: workspace 骨架与站点可构建

**Files:**
- Modify: `pnpm-workspace.yaml`（packages 列表加 `- 'docs'`）
- Modify: `package.json`（scripts 加 `docs:dev` / `docs:build` / `docs:preview` = `pnpm --filter @tim-form/docs dev|build|preview`）
- Modify: `README.md`（常用命令表后加「文档站（本地预览）」小节：两行说明 + `pnpm docs:dev`）
- Modify: `.gitignore`（加一行 `.vitepress/cache/`；`dist/` 已有全局规则覆盖产物）
- Create: `docs/package.json`、`docs/index.md`、`docs/.vitepress/config.mts`

**Interfaces:**
- Produces: 根脚本 `pnpm docs:dev|docs:build|docs:preview`（后续所有任务验收依赖）；`config.mts` 内 `normalizeBase(raw)` + `base`（Task 1 一次写好，后续任务只追加 nav/sidebar/vite 段）。

- [ ] **Step 1: 写 `docs/package.json`**

```json
{
  "name": "@tim-form/docs",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "description": "@tim-form/form-builder 文档站（VitePress）",
  "scripts": {
    "dev": "vitepress dev",
    "build": "vitepress build",
    "preview": "vitepress preview"
  },
  "dependencies": {
    "@arco-design/web-vue": "~2.59.0",
    "@tim-form/form-builder": "workspace:*",
    "vue": "~3.5.13"
  },
  "devDependencies": {
    "sass": "^2.3.0",
    "vitepress": "^1.6.4"
  },
  "engines": { "node": ">=20.0.0" }
}
```

- [ ] **Step 2: 写 `docs/.vitepress/config.mts` 基础版**

内容：从 `E:\Npm Public\tunnel-template\docs\.vitepress\config.mts` 平移 `normalizeBase()`（含 MSYS 注释）与 `base`；`defineConfig` 现有字段：`lang: 'zh-CN'`、`title: 'TIM FormBuilder'`、`description`（取根 package.json description）、`base`、`ignoreDeadLinks: false`、`srcExclude: ['plan/**', 'prompt/**', 'superpowers/**', 'analyze/**']`（含 analyze：fixtures 的 README 也不得成页面）、`lastUpdated: true`；themeConfig：`nav` 暂只有 `{ text: '首页', link: '/' }`（guide/dev 入口由 Task 3/8 补）、本地搜索中文翻译整段、`outline: [2, 3]`、`docFooter`/`lastUpdated`/`returnToTopLabel`/`sidebarMenuLabel`/`darkModeSwitchLabel`/主题切换文案、`footer`（MIT + Copyright © 2026 TIM FormBuilder）。**不要** `sidebar`、**不要** `vite` 段（Task 2 加）、socialLinks 暂不放（Task 8 定 github 链接）。

- [ ] **Step 3: 写 `docs/index.md` 首页**

VitePress home layout：`hero`（name: TIM FormBuilder，tagline: 表单设计器与渲染器——设计、渲染、校验、联动一体的 Vue 3 表单方案）+ `features` 三条（拖拽设计器 / 声明式渲染 / Schema 协议与校验）。**无** `actions`（页面不存在会死链，Task 3/8 补）。

- [ ] **Step 4: 改 workspace/根脚本/README/.gitignore**

按 Files 清单；README 小节用二级标题 `## 文档站（本地预览）`，内容一行说明 + 一个 bash 代码块（`pnpm docs:dev`）。

- [ ] **Step 5: 安装并验证 dev**

Run: `pnpm install`
Expected: 无错误，`docs/node_modules` 出现 vitepress/vue/arco，`@tim-form/form-builder` 为 workspace 链接。

Run: 后台起 `pnpm docs:dev`，然后 `curl -sf http://localhost:5274/ -o /dev/null -w "%{http_code}"`（vitepress 默认端口非 5274 时以启动日志为准）
Expected: `200`。停掉 dev。

- [ ] **Step 6: 验证 build（含 DOCS_BASE 子路径）**

Run: `pnpm docs:build`
Expected: 退出码 0。

Run: `DOCS_BASE=form-docs pnpm docs:build && grep -o '/form-docs/assets' docs/.vitepress/dist/index.html | head -1`
Expected: 输出 `/form-docs/assets`。再跑一次不带 DOCS_BASE 的 `pnpm docs:build` 恢复默认产物。

- [ ] **Step 7: Commit**

```bash
git add pnpm-workspace.yaml package.json README.md .gitignore docs/package.json docs/index.md docs/.vitepress/config.mts
git commit -m "feature(docs-site): 文档站 workspace 骨架与首页"
```

### Task 2: 主题与 demo 管线（首个可交互 demo）

**Files:**
- Create: `docs/.vitepress/theme/index.ts`
- Modify: `docs/.vitepress/config.mts`（加 `vite` 段）
- Create: `docs/guide/quickstart.md`、`docs/guide/demos/DemoQuickstart.vue`
- Modify: `docs/.vitepress/config.mts`（加 `sidebar['/guide/']`，仅「快速上手」一项）

**Interfaces:**
- Consumes: Task 1 的 `pnpm docs:dev|build`。
- Produces: theme（全局 Arco + 两份样式）与 vite alias/dedupe/ssr 配置——**后续所有 demo 页复用，不改**；demo 组件模式：`<ClientOnly>` 包裹 + `@tim-form/form-builder` 具名导入。

- [ ] **Step 1: 写 `docs/.vitepress/theme/index.ts`**

```ts
import DefaultTheme from 'vitepress/theme'
import ArcoVue from '@arco-design/web-vue'
import '@arco-design/web-vue/dist/arco.css'
import '@tim-form/form-builder/style.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.use(ArcoVue)
  },
}
```

- [ ] **Step 2: config.mts 加 `vite` 段**

`pkg` 助手与 alias 数组**逐字平移** `examples/vue-arco/vite.config.ts` 的 `sourceAlias`（4 个正则锚定裸名 + 2 个样式子路径，含原注释）；另加：

```ts
dedupe: ['vue', '@arco-design/web-vue'],
```

（在 `resolve` 内）；`server: { fs: { allow: [仓库根绝对路径] }, port: 5274 }`；`ssr: { noExternal: ['@tim-form/form-builder', '@tim-form/form-builder-vue', '@tim-form/form-builder-vue-arco', '@tim-form/form-builder-core', 'vue', '@arco-design/web-vue'] }`。

- [ ] **Step 3: 写 `docs/guide/demos/DemoQuickstart.vue`（demo 范式）**

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { FormRenderer, type FormRendererHandle, type FormSchema, type FormValues } from '@tim-form/form-builder'

const schema: FormSchema = {
  schemaVersion: 1,
  form: { layout: 'vertical', size: 'medium', labelAlign: 'left' },
  nodes: [
    { kind: 'field', id: 'name', type: 'input', label: '姓名', required: true },
    { kind: 'field', id: 'age', type: 'input-number', label: '年龄' },
  ],
}
const values = ref<FormValues>({})
const rendererRef = ref<FormRendererHandle>()
const result = ref('')

const handleValidate = async () => {
  const r = await rendererRef.value?.validate()
  result.value = r ? (r.valid ? '校验通过' : `校验失败（${r.issues.length} 项）`) : ''
}
</script>

<template>
  <ClientOnly>
    <div class="demo-box">
      <FormRenderer ref="rendererRef" :schema="schema" v-model:model-value="values" />
      <a-space>
        <a-button type="primary" @click="handleValidate">校验</a-button>
        <a-button @click="rendererRef?.reset()">重置</a-button>
      </a-space>
      <pre class="demo-dump">{{ JSON.stringify(values, null, 2) }}</pre>
      <a-alert v-if="result" :type="result.startsWith('校验通过') ? 'success' : 'warning'">{{ result }}</a-alert>
    </div>
  </ClientOnly>
</template>

<style scoped>
.demo-box { border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 16px; }
.demo-dump { font-size: 12px; }
</style>
```

- [ ] **Step 4: 写 `docs/guide/quickstart.md`**

frontmatter 无特殊项；H2 结构：`安装`（一句 + 指向 installation）、`注册`（main.ts 四行：ArcoVue / arco.css / form-builder/style.css / use，与 `examples/vue-arco/src/main.ts` 一致）、`声明 Schema`（上方 DemoQuickstart 的 schema JSON 代码块 + 逐字段一句说明：`schemaVersion: 1` / `form` 表单级配置 / `nodes` 节点数组，节点 `kind: 'field'` + `type` + `label` + `required`）、`渲染与取值`（嵌入 demo：`<DemoQuickstart />` + `<script setup>` 导入，VitePress md 内写法）、`下一步`（链接 designer/renderer 页——**此页尚不存在，写成纯文本预告，不加链接**，Task 4/5 落页后由对应任务回填真链接）。

- [ ] **Step 5: config.mts 加 sidebar**

```ts
sidebar: {
  '/guide/': [{ text: '开始', items: [{ text: '快速上手', link: '/guide/quickstart' }] }],
},
```

- [ ] **Step 6: 验证 demo 管线**

Run: `pnpm docs:build`
Expected: 退出码 0（SSG 阶段 ClientOnly 跳过浏览器渲染，不炸即管线通）。

Run: 后台 `pnpm docs:dev` → `curl -sf http://localhost:5274/guide/quickstart.html -o /dev/null -w "%{http_code}"`
Expected: `200`。浏览器（或 playwright-core 截图）打开该页人工抽查：表单渲染出两个控件、输入姓名留空点「校验」出失败提示、填值后受控值 JSON 实时更新。**这一步必须真实做过，不允许跳过**——它是 dedupe/alias/HMR 正确性的唯一证据。停 dev。

- [ ] **Step 7: Commit**

```bash
git add docs/.vitepress docs/guide
git commit -m "feature(docs-site): 主题接入 Arco 与快速上手嵌演示"
```

### Task 3: 简介 + 安装页与首页入口

**Files:**
- Create: `docs/guide/introduction.md`、`docs/guide/installation.md`
- Modify: `docs/.vitepress/config.mts`（nav 加「使用指南」；sidebar「开始」组补两项）
- Modify: `docs/index.md`（hero 加 actions：`使用指南` → `/guide/introduction`）

**Interfaces:**
- Consumes: Task 2 theme/sidebar 结构。
- Produces: `/guide/introduction` 路由（Task 8 的 nav/首页 actions 依赖）。

- [ ] **Step 1: 写 `docs/guide/introduction.md`**

H2：`是什么`（设计器 + 渲染器一体的 Vue 3 表单方案，Arco Design 视图）、`能做什么`（拖拽设计 → Schema 存储 → 声明式渲染 → 取值/校验/联动/上传）、`四包组成`（表格：包名 / 职责，数据取根 README 包结构表）、`适用场景`（低代码表单、动态表单、配置化问卷）。无 demo。

- [ ] **Step 2: 写 `docs/guide/installation.md`**

H2：`安装根包`（`pnpm add @tim-form/form-builder`，peer 要求 vue >=3.3 <4 + arco >=2.59 <3 一句）、`引入样式与注册`（两行 css + `app.use(ArcoVue)`，代码块同 quickstart）、`按需选包`（进阶表格：直接装根包 vs 分层装 core/vue/vue-arco，一句各自适用场景）。

- [ ] **Step 3: 补 nav/sidebar/actions**

nav：`{ text: '使用指南', link: '/guide/introduction' }`；sidebar「开始」组补 `简介`、`安装`（顺序：简介/安装/快速上手）；index.md hero actions 加主按钮 `使用指南`（theme: brand）→ `/guide/introduction`。

- [ ] **Step 4: 验证**

Run: `pnpm docs:build`
Expected: 退出码 0，无死链告警。

- [ ] **Step 5: Commit**

```bash
git add docs/guide docs/index.md docs/.vitepress/config.mts
git commit -m "docs(docs-site): 简介与安装页并接通首页入口"
```

### Task 4: 设计器教学页

**Files:**
- Create: `docs/guide/designer.md`、`docs/guide/demos/DemoDesigner.vue`
- Modify: `docs/.vitepress/config.mts`（sidebar 加「核心功能」组）、`docs/guide/quickstart.md`（下一步回填真链接）

**Interfaces:**
- Consumes: Task 2 的 theme/vite 段与 demo 范式。
- Produces: `/guide/designer` 路由。

- [ ] **Step 1: 写 `docs/guide/demos/DemoDesigner.vue`**

按 Task 2 范式：`<ClientOnly>` 包裹；`const schema = ref<FormSchema>({ schemaVersion: 1, form: {...}, nodes: [{ kind: 'field', id: 'name', type: 'input', label: '姓名' }] })`；`<FormDesigner v-model:schema="schema" ref="designerRef" />`；工具行两个按钮：`取当前 Schema`（`designerRef.value?.getSchema()` dump 到 `<pre>`，失败则改用直接 dump `schema.value`——以 handle 实际存在为准，参照 `packages/vue-arco/src/designer/DesignToolbar.vue:25-29` 的暴露方法）与 `撤销`（`undo()`）；下方 `<pre>` 实时 dump `schema.value`。

- [ ] **Step 2: 写 `docs/guide/designer.md`**

H2：`最简用法`（v-model:schema 一行代码 + 嵌 demo）、`界面导览`（三栏：组件面板 WidgetsPanel / 画布 DesignerCanvas / 属性面板 AttributePanel，各一句职责）、`Schema 进出`（受控 v-model:schema、`importSchema(raw)` 导入、getSchema/dump）、`撤销重做`（undo/redo 一句）。quickstart「下一步」把 designer/renderer 两行改为真链接（本任务先回填 designer，renderer 链接 Task 5 回填）。

- [ ] **Step 3: sidebar 加「核心功能」组**

`{ text: '核心功能', items: [{ text: '设计器', link: '/guide/designer' }] }`（renderer 由 Task 5 追加）。

- [ ] **Step 4: 验证**

Run: `pnpm docs:build`
Expected: 0。dev 起站浏览器抽查：设计器渲染、拖入控件、取 Schema dump 正确。

- [ ] **Step 5: Commit**

```bash
git add docs/guide docs/.vitepress/config.mts
git commit -m "docs(docs-site): 设计器教学页与嵌演示"
```

### Task 5: 渲染器教学页

**Files:**
- Create: `docs/guide/renderer.md`、`docs/guide/demos/DemoRenderer.vue`
- Modify: `docs/.vitepress/config.mts`（sidebar 核心功能追加）、`docs/guide/quickstart.md`（下一步 renderer 真链接）

**Interfaces:**
- Consumes: Task 2 管线。
- Produces: `/guide/renderer` 路由。

- [ ] **Step 1: 写 `docs/guide/demos/DemoRenderer.vue`**

**结构照抄 `examples/vue-arco/src/App.vue` 渲染器页签**（`FormRenderer ref` + `v-model:model-value` + 校验按钮 handle.validate() + 重置 handle.reset() + 受控值 dump 卡片），schema 用 DemoQuickstart 的两字段版加一个 `select`（静态 source：`{ kind: 'static', options: [{ label: '男', value: 'M' }, { label: '女', value: 'F' }] }`，id `'gender'`）。包 `<ClientOnly>`。

- [ ] **Step 2: 写 `docs/guide/renderer.md`**

H2：`数据回显`（modelValue 传入即回显，代码块）、`取值与校验`（受控 modelValue 即取值；handle.validate() 返回 `{ valid, issues }`；reset() 重置）、`联动反应`（reactions 一句话 + 指向 schema 页）、`嵌演示`（DemoRenderer）。

- [ ] **Step 3: sidebar 核心功能追加 `{ text: '渲染器', link: '/guide/renderer' }`；quickstart 回填 renderer 链接**

- [ ] **Step 4: 验证**

Run: `pnpm docs:build` → 0；dev 浏览器抽查回显/校验/重置三行为。

- [ ] **Step 5: Commit**

```bash
git add docs/guide docs/.vitepress/config.mts
git commit -m "docs(docs-site): 渲染器教学页与嵌演示"
```

### Task 6: Schema 协议页并收编栅格样例

**Files:**
- Create: `docs/guide/schema.md`、`docs/guide/demos/DemoSchemaNest.vue`
- Delete: `docs/add-info/`（内容收编后 `git rm -r`）
- Modify: `docs/.vitepress/config.mts`（sidebar 加「参考」组）

**Interfaces:**
- Consumes: Task 2 管线；`docs/add-info/栅格与标签嵌套数据样例.md`（收编素材）。
- Produces: `/guide/schema` 路由。

- [ ] **Step 1: 写 `docs/guide/schema.md`（主体）**

H2 与要点（事实来源 `packages/core/src/schema/types.ts` + `docs/analyze/form-builder-schema-spec.md`，写成教学体而非摘抄）：
- `顶层结构`：FormSchema 五字段表（`schemaVersion: 1` / `form: { layout, size, labelAlign }` / `nodes` / `dataSources?` / `extensions?`）。
- `三类节点`：`kind: 'field' | 'display' | 'layout'` 表 + 各一 JSON 例（field: input；display: divider；layout: grid）。
- `字段节点常用属性`：id/type/label/required/defaultValue/source/props/hidden/reactions/extensions——表格，语义一句（hidden 是「不渲染不校验但保留值」）。
- `静态数据源`：source.kind static 代码块（label/value）。
- `校验`：`validateSchema(schema, { reactionsEnabled: true, declaredNamespaces: arcoAdapter.namespaces })` 返回 issues 数组，代码块取自 App.vue:19 用法。

- [ ] **Step 2: 收编 add-info 样例**

读 `docs/add-info/栅格与标签嵌套数据样例.md`，把其中栅格与标签（tab）嵌套数据样例改写为 `嵌套布局` H2 节的 JSON 代码块（保留其数据含义，路径引用改为文档站语境）；随后 `git rm -r docs/add-info`。

- [ ] **Step 3: 写 `docs/guide/demos/DemoSchemaNest.vue`**

按范式：schema 为 grid 两列（参照 `docs/add-info` 样例或 `docs/analyze/fixtures/migrated/legacy-grid-2col.migrated.json`）嵌 input/textarea，`<FormRenderer>` 渲染 + 受控 dump。

- [ ] **Step 4: sidebar 加「参考」组**

`{ text: '参考', items: [{ text: 'Schema 协议', link: '/guide/schema' }] }`（fields 由 Task 7 追加）。

- [ ] **Step 5: 验证**

Run: `pnpm docs:build` → 0；dev 浏览器抽查嵌套 demo 布局生效。

- [ ] **Step 6: Commit**

```bash
git add docs/guide docs/.vitepress/config.mts
git rm -r docs/add-info
git commit -m "docs(docs-site): Schema 协议页并收编栅格标签嵌套样例"
```

### Task 7: 内置字段清单页

**Files:**
- Create: `docs/guide/fields.md`、`docs/guide/demos/DemoFields.vue`
- Modify: `docs/.vitepress/config.mts`（sidebar 参考组追加）

**Interfaces:**
- Consumes: Task 2 管线；`builtinTypes`（`@tim-form/form-builder` 具名导出）。
- Produces: `/guide/fields` 路由；guide 七页齐全。

- [ ] **Step 1: 写 `docs/guide/fields.md`**

H2 三组表格，**数据取自 `packages/core/src/registry/builtin.ts:43-70` 的 18 项 builtinTypes**（type / 标题 / valueType 三列）：
- `字段组件`（13 项）：input、textarea、input-number、input-tag、select、radio、checkbox、switch、rate、slider、date-picker、cascader、upload——备注列点出：select/radio/checkbox 默认自带静态选项 source、upload 默认 `listType: 'picture'`。
- `展示组件`（3 项）：button、typography、divider。
- `布局容器`（2 项）：grid（栅格分栏）、tab（标签页分区）。
尾节 `逐个预览`：嵌 `DemoFields`。

- [ ] **Step 2: 写 `docs/guide/demos/DemoFields.vue`**

按范式：一个 `FormSchema`，nodes 依次列出全部 13 种字段类型（select/radio/checkbox/cascader 带 static source，其余裸 `{ kind: 'field', id, type, label }`）+ divider 展示件 + 一个单列 grid 嵌示例；`<FormRenderer>` 只读渲染（无工具按钮），受控 dump。

- [ ] **Step 3: sidebar 参考组追加 `{ text: '内置字段', link: '/guide/fields' }`**

- [ ] **Step 4: 验证**

Run: `pnpm docs:build` → 0；dev 浏览器抽查 18 类节点全部渲染无空白项。

- [ ] **Step 5: Commit**

```bash
git add docs/guide docs/.vitepress/config.mts
git commit -m "docs(docs-site): 内置字段清单页与全类型预览"
```

### Task 8: 开发文档五页与提交规范收编

**Files:**
- Create: `docs/dev/setup.md`、`docs/dev/architecture.md`、`docs/dev/dev-standard.md`、`docs/dev/testing.md`、`docs/dev/release.md`
- Delete: `docs/rules/`（内容收编后 `git rm -r`）
- Modify: `docs/.vitepress/config.mts`（nav 加「开发文档」、sidebar 加 `'/dev/'`）、`docs/index.md`（actions 加 `开发文档` → `/dev/setup`）、socialLinks 加 GitHub（`https://github.com/CrowBlock8192/tim-form-builder`，SVG 取 tunnel config 同款 github 图标）

**Interfaces:**
- Consumes: 无代码依赖；内容事实源为根 README、`docs/rules/code-commit-standard.md`、changesets 配置。
- Produces: `/dev/setup` 路由与 dev 侧边栏骨架（Task 9 加参考资料组）。

- [ ] **Step 1: 写 `docs/dev/setup.md`**

H2：`环境要求`（Node >= 20、corepack enable 启 pnpm）、`安装`（`pnpm install`）、`常用命令`（根 README 命令表全集 + `pnpm docs:dev`）、`目录速览`（packages/examples/docs/scripts 一层树）。

- [ ] **Step 2: 写 `docs/dev/architecture.md`**

H2：`四包职责`（根 README 包结构表）、`依赖方向`（core ← vue ← vue-arco ← form-builder，一句为何 core 无 UI 依赖）、`开发态源码直连`（examples `dev:src` 与文档站同款 alias 思路：改包即热更，消费验证走真实产物）。

- [ ] **Step 3: 写 `docs/dev/dev-standard.md` 并删 rules/**

以 `docs/rules/code-commit-standard.md` 为底本改写：保留 commit message 格式、type 枚举表、scope/subject 规则与示例、分支命名表、MR 流程图、提交检查清单；`pnpm commit` 说明保留。改写后 `git rm -r docs/rules`。

- [ ] **Step 4: 写 `docs/dev/testing.md`**

H2：`类型检查`（`pnpm typecheck`：tsc/vue-tsc 逐包串行）、`单元与组件测试`（`pnpm test`：Vitest 按包分项目）、`消费验证`（`pnpm verify:consumption`：先 build → 打包 → 工作区外安装 → 入口/类型/样式/包内容检查，流程一句）。

- [ ] **Step 5: 写 `docs/dev/release.md`**

H2：`版本策略`（changesets fixed 组、四包同版本）、`流程`（`pnpm changeset` → `pnpm run version`（撞名须带 run）→ `pnpm release`（需 npm 登录））、`应急回滚`（一句 npm dist-tag/撤版指引，与 spec 非目标不冲突——只讲操作不讲基建）。

- [ ] **Step 6: 补 nav/sidebar/actions/socialLinks**

nav 加 `{ text: '开发文档', link: '/dev/setup' }`；sidebar 加：

```ts
'/dev/': [
  { text: '开发指南', items: [
    { text: '环境搭建', link: '/dev/setup' },
    { text: '包架构', link: '/dev/architecture' },
    { text: '开发规范', link: '/dev/dev-standard' },
    { text: '测试与质量', link: '/dev/testing' },
    { text: '发布规范', link: '/dev/release' },
  ] },
],
```

index.md actions 加次按钮 `开发文档`（theme: alt）→ `/dev/setup`。

- [ ] **Step 7: 验证**

Run: `pnpm docs:build`
Expected: 0，无死链。

- [ ] **Step 8: Commit**

```bash
git add docs/dev docs/index.md docs/.vitepress/config.mts
git rm -r docs/rules
git commit -m "docs(docs-site): 开发文档五页并收编提交规范"
```

### Task 9: analyze 迁移与注释指针更新

**Files:**
- Move: `docs/analyze/{form-builder-api-contract,form-builder-capability-matrix,form-builder-compatibility,form-builder-dependency-audit,form-builder-migration-spec,form-builder-schema-spec,form-builder-upload-linkage}.md` → `docs/dev/reference/`（`git mv`）
- Move: `docs/analyze/README.md` → `docs/dev/reference/index.md`（git mv 后改名）
- Modify: `packages/**` 9 处注释指针（精确清单见 Step 3）、`docs/dev/reference/` 内 fixtures 文本引用
- Modify: `docs/.vitepress/config.mts`（dev sidebar 加「参考资料」组）
- **不动**: `docs/analyze/fixtures/**`（被包源码 import，红线）

**Interfaces:**
- Consumes: Task 8 的 `'/dev/'` sidebar。
- Produces: `/dev/reference/*` 路由；包源码注释指向新路径。

- [ ] **Step 1: 迁移文件**

```bash
mkdir -p docs/dev/reference
git mv docs/analyze/form-builder-api-contract.md docs/dev/reference/
git mv docs/analyze/form-builder-capability-matrix.md docs/dev/reference/
git mv docs/analyze/form-builder-compatibility.md docs/dev/reference/
git mv docs/analyze/form-builder-dependency-audit.md docs/dev/reference/
git mv docs/analyze/form-builder-migration-spec.md docs/dev/reference/
git mv docs/analyze/form-builder-schema-spec.md docs/dev/reference/
git mv docs/analyze/form-builder-upload-linkage.md docs/dev/reference/
git mv docs/analyze/README.md docs/dev/reference/index.md
```

- [ ] **Step 2: 修迁移后文档内的 fixtures 文本引用**

Run: `grep -rn "analyze/fixtures\|fixtures/" docs/dev/reference/`
对每处：相对引用改为仓库根路径 `docs/analyze/fixtures/...`（文本与代码块内均改）；若 `docs/analyze/fixtures/README.md`、`docs/analyze/fixtures/migrated/README.md` 有指向已迁走 md 的文本引用，同步改为 `docs/dev/reference/...`。

- [ ] **Step 3: 更新包源码注释指针（9 处，仅字符串替换）**

替换规则：`docs/analyze/form-builder-api-contract.md` → `docs/dev/reference/form-builder-api-contract.md`；`docs/analyze/form-builder-schema-spec.md` → `docs/dev/reference/form-builder-schema-spec.md`。涉及（grep 已核）：

```text
packages/core/src/services.ts:32                      api-contract
packages/core/src/runtime/values.ts:6                 schema-spec
packages/core/src/schema/types.ts:3                   schema-spec
packages/core/src/registry/builtin.ts:5               schema-spec
packages/vue/src/renderer/useFormRenderer.ts:22       api-contract
packages/vue/src/renderer/types.ts:3                  api-contract
packages/vue/src/renderer/useUploadField.ts:19        api-contract
packages/vue/src/designer/types.ts:3                  api-contract
packages/vue/src/designer/useFormDesigner.ts:22       api-contract
packages/vue-arco/src/views/fields/upload-view.vue:9  api-contract
```

**不改**：`packages/core/src/migration/migrate.test.ts` 的 6 个 fixtures import 与 :10 注释（fixtures 未动）。

- [ ] **Step 4: 核对 superpowers 历史文档（只查不改）**

Run: `grep -rln "docs/analyze" docs/superpowers/ || echo none`
有结果：**记录数量，不修改**（specs/plans 是带日期的历史决策记录，改写历史无益）。

- [ ] **Step 5: dev sidebar 加参考资料组**

`'/dev/'` 数组追加 `{ text: '参考资料', items: [{ text: '文档地图', link: '/dev/reference/' }, { text: 'Schema 规范', link: '/dev/reference/form-builder-schema-spec' }, { text: 'API 契约', link: '/dev/reference/form-builder-api-contract' }, { text: '迁移规范', link: '/dev/reference/form-builder-migration-spec' }, { text: '兼容性', link: '/dev/reference/form-builder-compatibility' }, { text: '能力矩阵', link: '/dev/reference/form-builder-capability-matrix' }, { text: '依赖审计', link: '/dev/reference/form-builder-dependency-audit' }, { text: '上传联动', link: '/dev/reference/form-builder-upload-linkage' }] }`。

- [ ] **Step 6: 验证**

Run: `grep -rn "docs/analyze" packages/ | grep -v fixtures`
Expected: **空输出**（fixtures 路径保留，md 指针清零）。

Run: `pnpm typecheck && pnpm test && pnpm docs:build`
Expected: 全部通过（注释改动零逻辑影响；站点无死链）。

- [ ] **Step 7: Commit**

```bash
git add docs/dev docs/.vitepress/config.mts packages
git commit -m "refactor(docs): analyze 分析文档迁入 dev/reference 并同步注释指针"
```

### Task 10: 目录收尾与全站验收

**Files:**
- Delete: `docs/example/`、`docs/explan/`（空目录）
- Verify: 全站产物与主工程脚本语义

**Interfaces:**
- Consumes: 前 9 个任务的全部产出。

- [ ] **Step 1: 删空目录**

Run: `ls -A docs/example docs/explan`
Expected: 两处均空。若非空：**停止，向发起方报告内容**，不得删除。

```bash
rmdir docs/example docs/explan
```

（空目录不在 git 索引内，rmdir 即可，无需提交动作；此步无独立 commit。）

- [ ] **Step 2: 全站构建与反目标核对**

Run: `pnpm docs:build && find docs/.vitepress/dist \( -path "*plan*" -o -path "*prompt*" -o -path "*superpowers*" \) | head -5`
Expected: **空输出**（plan/prompt/superpowers 目录树整体不进 dist；fixtures 在 analyze/ 下同被 srcExclude，可另以 `find docs/.vitepress/dist -path "*analyze*"` 复核为空）。

- [ ] **Step 3: 主工程语义核对**

Run: `pnpm typecheck && pnpm test && pnpm lint`
Expected: 全绿，与今日行为一致（docs 无这些脚本，不参与）。

- [ ] **Step 4: dev 全站人工走查**

后台 `pnpm docs:dev` → 浏览器走查：首页 → 使用指南七页 → 开发文档五页 + 参考资料组；确认每个 demo 可交互、控制台无 vue 多实例警告。停 dev。

- [ ] **Step 5: 验收清单**

- [ ] guide 7 页 + dev 5 页 + reference 8 页全部可达
- [ ] quickstart/designer/renderer/schema/fields 各有可交互 demo
- [ ] `DOCS_BASE` 子路径构建可用（Task 1 已验，此处确认未被后续任务破坏）
- [ ] `docs/rules/`、`docs/add-info/`、`docs/example/`、`docs/explan/` 已不存在
- [ ] 包源码注释零 `docs/analyze/*.md` 死指针

- [ ] **Step 6: 收尾提交（仅当 Step 1 之外的文件有变动）**

若全站走查中修了文案/样式小问题：

```bash
git add -A docs
git commit -m "docs(docs-site): 走查修正与目录收尾"
```

无变动则跳过。




