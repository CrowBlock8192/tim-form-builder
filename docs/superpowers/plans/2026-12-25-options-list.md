# 选项列表对齐旧版可选项 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 设计器 select / radio / checkbox 的选项列表编辑器对齐旧版"可选项"块：数据源三态切换（静态/JSON/接口）、旧版静态编辑样式、JSON 编辑复用 JsonArea、接口模式占位并使默认值退化为输入框。

**Architecture:** 只动 `packages/vue-arco` 设计器编辑器三件套。`OptionsList.vue` 成为三态编辑器，切换态持久化在 `node.extensions.dataSourceMode`（协议不动：静态/JSON 都写 `source.kind='static'`，接口模式不碰 `source`）；`DefaultValueEditor.vue` 读同一扩展字段做默认值联动；`FieldPropsEditor.vue` 仅改三处行标签。

**Tech Stack:** Vue 3.3 组合式 API、Arco Design 2.59（显式导入，无自动导入插件）、Vitest + happy-dom + @vue/test-utils。

**Spec:** `docs/superpowers/specs/2026-12-25-options-list-design.md`

## Global Constraints

- 包分层：只改 `packages/vue-arco`，不改 `packages/core`、`packages/vue` 的协议、渲染器与迁移规则。
- 图标显式导入：`import { IconMinus } from '@arco-design/web-vue/es/icon'`，模板用 `<IconMinus />`（ArcoVue 全局插件不含图标，`icon-minus` 不会解析；rollup external 正则已覆盖 `@arco-design/web-vue/*`）。
- 交互文案照抄旧版：`静态数据` `JSON数据` `接口数据` `增加可选值` `远程请求开发中` `可选项` `选项名` `值`。
- TS strict；包 lib 为 ES2020——不得使用 `Array.prototype.at()`。
- 测试环境：Arco 全量组件经 `src/test-setup.ts` 的 `config.global.plugins = [ArcoVue]` 注册；新测试文件放 `src/designer/editors/`（vitest include `src/**/*.test.ts`）。
- 测试命令从仓库根执行：`pnpm exec vitest run --project vue-arco src/designer/editors`；类型检查：`pnpm --filter @tim-form/form-builder-vue-arco typecheck`。
- 提交规范：`<type>(<scope>): <中文 subject ≤72 字，无句号>`，scope 用 `designer`。

## Review Focus

1. **provider 数据源进入设计器**（迁移或手改 JSON 产生 `source.kind='provider'`）：按静态空行展示不崩溃；一旦编辑选项即覆盖为 static。→ Task 1「provider 源不崩溃」测试。
2. **extensions.dataSourceMode 非法值**（旧数据 / 手改 schema）：回落 `'static'` 展示。→ Task 1「非法模式回落」测试。
3. **JSON 提交非数组**（对象/字符串）：原样透传给 `source.options`，由 schema 校验报错（与级联 JsonArea 一致），不静默吞数据。→ Task 1「JSON 非数组透传」测试。
4. **接口模式下已有非字符串默认值**（切模式前遗留的数字/数组）：输入框显示空、可直接覆盖或清空，不崩溃。→ Task 2「非字符串默认值」测试。
5. **切模式不得丢失其他 extensions**（如 `arco` 命名空间扩展）：setMode 用展开保留其余键。→ Task 1「切模式保留扩展」测试。

---

### Task 1: OptionsList 三态切换与静态编辑对齐

**Files:**
- Modify: `packages/vue-arco/src/designer/editors/OptionsList.vue`
- Modify: `packages/vue-arco/src/designer/editors/FieldPropsEditor.vue`（三处标签"选项列表"→"可选项"）
- Test: `packages/vue-arco/src/designer/editors/OptionsList.test.ts`（新建）

**Interfaces:**
- Consumes: 现有 `OptionsList` props（`node: FieldNode`、`patch: (partial: Partial<FormNode>) => void`）与 `JsonArea` props（`value: unknown`、`commit: (parsed: unknown) => void`、`placeholder?: string`、`rows?: number`）。
- Produces（Task 2 依赖）: 模式状态约定——`node.extensions?.dataSourceMode` 为 `'static' | 'json' | 'remote'`，缺省/非法回落 `'static'`；接口模式不写 `source`，静态/JSON 模式写 `source: { kind: 'static', options }`。

- [ ] **Step 1: 写失败测试** `OptionsList.test.ts`

骨架（各测试复用）：

```ts
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import OptionsList from './OptionsList.vue'
import type { FieldNode } from '@tim-form/form-builder-vue'

const node = (extra: Partial<FieldNode> = {}): FieldNode =>
  ({ kind: 'field', id: 'a', type: 'radio', label: '单选', ...extra }) as FieldNode
const staticNode = (options: unknown[], extensions?: Record<string, unknown>): FieldNode =>
  node({ source: { kind: 'static', options } as FieldNode['source'], extensions: extensions as FieldNode['extensions'] })
const mountList = (n: FieldNode) => {
  const patch = vi.fn()
  return { wrapper: mount(OptionsList, { props: { node: n, patch } }), patch }
}
const lastPatch = (patch: ReturnType<typeof vi.fn>) => patch.mock.calls[patch.mock.calls.length - 1]?.[0] as Record<string, unknown>
```

用例（`describe('选项列表三态编辑')`）：

1. 「静态模式渲染与增删改」：`staticNode([{ label: '甲', value: '1' }, { label: '乙', value: '2' }])` → `findAll('.fb-editor-row')` 长度 2，首行 `input` 元素值为 `'甲'`；点击 `button.fb-editor-row__add` → `lastPatch(patch).source` 深度等于 `{ kind: 'static', options: [甲, 乙, { label: '选项3', value: 'option 3' }] }`；点击 `.fb-editor-row` 内 `.arco-btn` → options 长度 1；对首行 input `setValue('丙')` 并触发 change → 首项 label 为 `'丙'`。
2. 「切模式写入 extensions 并保留其他扩展」：`staticNode([...], { arco: { prepend: '$' } })` → `findAll('.arco-radio input')` 共 3 个；对第 2 个 `setValue(true)` → `lastPatch(patch).extensions` 深度等于 `{ arco: { prepend: '$' }, dataSourceMode: 'json' }`；对第 3 个 `setValue(true)` → `dataSourceMode: 'remote'`。
3. 「接口模式占位不改 source」：`staticNode([甲], …'remote')` → `.fb-editor-hint` 文本含 `远程请求开发中`，`.fb-editor-row` 不存在，`patch` 未被调用。
4. 「JSON 模式经 JsonArea 提交」：mode `'json'` 的 staticNode → 对 `textarea` `setValue('[{"label":"甲","value":"1"}]')` 后 `trigger('blur')` → `lastPatch(patch).source` 深度等于 `{ kind: 'static', options: [{ label: '甲', value: '1' }] }`；非法 JSON `setValue('{bad')` + blur → `.fb-editor-error` 存在且 `patch` 未被调用。
5. 「JSON 非数组透传」：mode `'json'` → textarea `setValue('{"a":1}')` + blur → `lastPatch(patch).source.options` 深度等于 `{ a: 1 }`（schema 校验负责报错）。
6. 「provider 源不崩溃」：`node({ source: { kind: 'provider', providerId: 'p1' } })` → 挂载成功、`.fb-editor-row` 长度 0；点添加 → `source` 被覆盖为 `{ kind: 'static', options: [1 项] }`。
7. 「非法模式回落静态」：`staticNode([甲], { dataSourceMode: 'bogus' })` → `.fb-editor-row` 长度 1（显示静态编辑）。

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm exec vitest run --project vue-arco src/designer/editors`
Expected: FAIL（新增用例因模板仍为单态静态编辑而失败）

- [ ] **Step 3: 实现 OptionsList 三态**

script 增补（保留现有 `rows`/`write`/`setLabel`/`setValue`/`add`/`remove` 逻辑不动）：

```ts
import { IconMinus } from '@arco-design/web-vue/es/icon'
import JsonArea from './JsonArea.vue'

type DataSourceMode = 'static' | 'json' | 'remote'

const mode = computed<DataSourceMode>(() => {
  const v = (props.node.extensions as Record<string, unknown> | undefined)?.dataSourceMode
  return v === 'json' || v === 'remote' ? v : 'static'
})

function setMode(next: DataSourceMode): void {
  props.patch({ extensions: { ...(props.node.extensions ?? {}), dataSourceMode: next } } as Partial<FormNode>)
}

/** JSON 模式提交：非数组原样透传，schema 校验负责报错（与级联一致） */
const commitJson = (v: unknown): void => props.patch({ source: { kind: 'static', options: v } } as Partial<FormNode>)
```

模板结构（文案与类名照此，静态分支的行内两输入与 `add`/`remove` 沿用现有实现）：

```html
<a-radio-group size="small" type="button" class="w-full" :model-value="mode" @change="(v: unknown) => setMode(v as DataSourceMode)">
  <a-radio value="static">静态数据</a-radio>
  <a-radio value="json">JSON数据</a-radio>
  <a-radio value="remote">接口数据</a-radio>
</a-radio-group>
<!-- mode==='static'：现有 fb-editor-row 行；删除钮改为 -->
<a-button size="mini" status="danger" type="outline" @click="remove(i)"><template #icon><IconMinus /></template></a-button>
<!-- 添加钮：文案改"增加可选值"，追加 type="outline" -->
<a-button size="mini" long type="outline" class="fb-editor-row__add" @click="add">增加可选值</a-button>
<!-- mode==='json' -->
<JsonArea :value="rows" :rows="6" placeholder='[{"label":"选项","value":"option 1"}]' :commit="commitJson" />
<!-- mode==='remote' -->
<div class="fb-editor-hint">远程请求开发中</div>
```

`add` 的默认行保持现有生成规则 `选项${n+1}` / `option ${n+1}`（不随旧版改为空串）。

- [ ] **Step 4: FieldPropsEditor 三处标签改"可选项"**

`FieldPropsEditor.vue` 中 select / radio / checkbox 三个 `<a-form-item label="选项列表">` 改 `label="可选项"`（cascader 的"选项树（JSON）"不动）。

- [ ] **Step 5: 跑测试与类型检查通过**

Run: `pnpm exec vitest run --project vue-arco src/designer/editors` → PASS（7 用例）
Run: `rg -c "可选项" packages/vue-arco/src/designer/editors/FieldPropsEditor.vue` → 3；`rg -c "选项列表" …FieldPropsEditor.vue` → 0
Run: `pnpm --filter @tim-form/form-builder-vue-arco typecheck` → 无错误

- [ ] **Step 6: 提交**

```bash
git add packages/vue-arco/src/designer/editors/OptionsList.vue packages/vue-arco/src/designer/editors/OptionsList.test.ts packages/vue-arco/src/designer/editors/FieldPropsEditor.vue
git commit -m "feature(designer): 选项列表编辑器对齐旧版可选项交互"
```

### Task 2: 接口模式下默认值退化为输入框

**Files:**
- Modify: `packages/vue-arco/src/designer/editors/DefaultValueEditor.vue`
- Test: `packages/vue-arco/src/designer/editors/DefaultValueEditor.test.ts`（新建）

**Interfaces:**
- Consumes: Task 1 的模式约定——`node.extensions?.dataSourceMode === 'remote'` 视为接口模式。
- Produces: 无下游消费。

- [ ] **Step 1: 写失败测试** `DefaultValueEditor.test.ts`

骨架（复用 Task 1 的 `node`/`staticNode`/`lastPatch` 写法，导入 `DefaultValueEditor`）：

```ts
import DefaultValueEditor from './DefaultValueEditor.vue'
const mountEditor = (n: FieldNode) => {
  const patch = vi.fn()
  return { wrapper: mount(DefaultValueEditor, { props: { node: n, patch } }), patch }
}
```

用例（`describe('默认值编辑器')`）：

1. 「静态模式为选项下拉」：radio `staticNode`（options 甲/乙）+ `defaultValue: '1'` → `.arco-select` 存在。
2. 「接口模式退化为输入框」：同上但 `extensions: { dataSourceMode: 'remote' }` → `.arco-select` 不存在，`input` 存在且值为空；`setValue('9')` → `lastPatch(patch).defaultValue === '9'`；`setValue('')` → `lastPatch(patch).defaultValue === undefined`。
3. 「非字符串默认值不崩溃」：remote 模式 + `defaultValue: 5` → 挂载成功、input 显示空；`setValue('7')` → patch 为 `'7'`（字符串，类型随输入框约定）。

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm exec vitest run --project vue-arco src/designer/editors/DefaultValueEditor.test.ts`
Expected: FAIL（remote 模式仍渲染 a-select）

- [ ] **Step 3: 实现 remote 分支**

`DefaultValueEditor.vue` script 增一行计算，模板在 select/radio/checkbox 分支前插入输入框分支：

```ts
const remoteMode = computed(() => (props.node.extensions as Record<string, unknown> | undefined)?.dataSourceMode === 'remote')
```

```html
<a-input v-if="['select', 'radio', 'checkbox'].includes(node.type) && remoteMode" size="small"
  placeholder="留空则无初始值" :model-value="typeof defaultValue === 'string' ? defaultValue : undefined" allow-clear
  @update:model-value="(v: string) => setDefault(v)" />
<a-select v-else-if="['select', 'radio', 'checkbox'].includes(node.type)" …（现有实现不动） />
```

- [ ] **Step 4: 跑测试与类型检查通过**

Run: `pnpm exec vitest run --project vue-arco src/designer/editors` → PASS（Task 1 + Task 2 全部用例）
Run: `pnpm --filter @tim-form/form-builder-vue-arco typecheck` → 无错误

- [ ] **Step 5: 提交**

```bash
git add packages/vue-arco/src/designer/editors/DefaultValueEditor.vue packages/vue-arco/src/designer/editors/DefaultValueEditor.test.ts
git commit -m "feature(designer): 接口数据模式下默认值退化为输入框"
```

