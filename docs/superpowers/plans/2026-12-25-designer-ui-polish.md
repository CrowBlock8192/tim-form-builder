# 设计器 UI 对齐参考图抛光 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 设计器四区域(控件库/工具栏/属性面板/画布)对齐参考图观感,纯表现层改动。

**Architecture:** 新增 `widget-icons.ts` 图标映射模块;WidgetsPanel 改双列图标卡片 + 分组折叠;Toolbar 图标化;AttributePanel 改双页签;style.scss 承载全部样式。拖拽/Schema/受控快照逻辑零改动。

**Tech Stack:** Vue 3 SFC + @arco-design/web-vue@2.59(显式导入图标)+ vitest/happy-dom + @vue/test-utils。

**Spec:** `docs/superpowers/specs/2026-12-25-designer-ui-polish-design.md`

## Global Constraints

- 不新增依赖;图标一律 `import { IconXxx } from '@arco-design/web-vue/es/icon'`(与 `OptionsList.vue` 同款显式导入)
- 不改拖拽(`vuedraggable` 配置)、Schema、受控快照逻辑;只动模板与样式
- 颜色只用现有 token:`var(--color-*)` / `rgb(var(--primary-*))`
- 提交格式 `<type>(<scope>): <中文subject>`,无 body,scope 用 `designer`,UI 类 type 用 `ui`
- 单包测试命令:`cd packages/vue-arco && pnpm exec vitest run <file>`;全量:`pnpm test`(仓库根);类型检查:`cd packages/vue-arco && pnpm typecheck`

## Review Focus

1. 未在映射表里的控件类型(未来经 adapter 注册的自定义控件):chip 必须仍渲染且带 IconNav 兜底图标 → `widget-icons.test.ts` 未知类型断言(Task 1)。
2. 分组折叠后 chip 仍是可拖拽源(`group: { name: 'fb-canvas', pull: 'clone', put: false }` 原样保留)→ Task 2 测试折叠后再断言 chip 仍在 draggable 容器内。
3. 用户手动切回「表单设置」页签后再选节点,必须强制切回「组件设置」→ Task 4 测试。
4. 工具栏图标化后预览 modal 与清空 popconfirm 功能不回归 → Task 3 测试点击预览后 modal 文案出现。
5. 所有模板里用到的 IconXxx 必须显式导入(vue-tsc 不保证拦住遗漏)→ 每个任务收尾自查 import 清单,Task 5 typecheck+build 兜底。

---

### Task 1: 图标映射模块 widget-icons.ts

**Files:**
- Create: `packages/vue-arco/src/designer/widget-icons.ts`
- Create: `packages/vue-arco/src/designer/widget-icons.test.ts`

**Interfaces:**
- Consumes: `builtinTypes`(`@tim-form/form-builder-vue`)
- Produces: `widgetIcon(type: string): Component` — 18 个内置类型全部显式映射,未映射回落 `IconNav`;仅 Task 2 消费,不进包导出

映射表(锁死,type → 图标):grid→IconApps、tab→IconLayout、input→IconEdit、textarea→IconAlignLeft、input-number→IconFormula、input-tag→IconTag、select→IconList、radio→IconRecord、checkbox→IconCheckSquare、switch→IconSwap、rate→IconStar、slider→IconSound、date-picker→IconCalendar、cascader→IconMindMapping、upload→IconUpload、button→IconLaunch、typography→IconH1、divider→IconMinus。

- [ ] **Step 1: 写失败测试** `widget-icons.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { builtinTypes } from '@tim-form/form-builder-vue'
import { IconCalendar, IconEdit, IconNav } from '@arco-design/web-vue/es/icon'
import { widgetIcon } from './widget-icons.js'

describe('widgetIcon', () => {
  it('内置类型全部显式映射(不走兜底)', () => {
    for (const type of Object.keys(builtinTypes)) {
      expect(widgetIcon(type), `类型 ${type} 缺图标映射`).not.toBe(IconNav)
    }
  })
  it('抽查映射正确', () => {
    expect(widgetIcon('input')).toBe(IconEdit)
    expect(widgetIcon('date-picker')).toBe(IconCalendar)
  })
  it('未知类型回落 IconNav', () => {
    expect(widgetIcon('not-exist')).toBe(IconNav)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/vue-arco && pnpm exec vitest run src/designer/widget-icons.test.ts`
Expected: FAIL(模块不存在)

- [ ] **Step 3: 实现 `widget-icons.ts`**

签名:`export function widgetIcon(type: string): Component`(`Component` 从 `'vue'` 导入)。实现:`Record<string, Component>` 映射表按上表逐条写死 + `map[type] ?? IconNav`,不做动态推导。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd packages/vue-arco && pnpm exec vitest run src/designer/widget-icons.test.ts`
Expected: 3 passed

- [ ] **Step 5: 提交**

```bash
git add packages/vue-arco/src/designer/widget-icons.ts packages/vue-arco/src/designer/widget-icons.test.ts
git commit -m "feature(designer): 新增控件图标映射模块"
```

### Task 2: 控件库图标卡片与分组折叠

**Files:**
- Modify: `packages/vue-arco/src/designer/WidgetsPanel.vue`
- Modify: `packages/vue-arco/src/style.scss`
- Create: `packages/vue-arco/src/designer/WidgetsPanel.test.ts`

**Interfaces:**
- Consumes: `widgetIcon(type)`(Task 1)
- Produces: 无(下游无人消费)

- [ ] **Step 1: 写失败测试** `WidgetsPanel.test.ts`

schema 最小样例:`{ form: { layout: 'vertical', size: 'medium', labelAlign: 'left' }, nodes: [] } as FormSchema`(文件内局部常量,两个测试共用)。

```ts
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { FormSchema } from '@tim-form/form-builder-vue'
import WidgetsPanel from './WidgetsPanel.vue'

const schema = { form: { layout: 'vertical', size: 'medium', labelAlign: 'left' }, nodes: [] } as FormSchema

const mountPanel = () => mount(WidgetsPanel, { props: { schema } })
```

断言三个用例:
1. `findAll('.fb-widget-chip')` 长度为 18;第一个 chip 内 `find('svg')` 存在(图标已渲染)。
2. 点击第一个分组标题(`.fb-widgets-panel__group-title`),该分组 `.fb-widgets-panel__items` 的 `element.style.display === 'none'`;再点一次恢复为空/非 none(v-show 切换)。
3. 折叠其余分组只影响本分组:点第一个分组标题后,`findAll('.fb-widget-chip')` 剩 16 个可见 chip 属于其余分组且仍在 draggable 容器(`.fb-widgets-panel__items`)内(Review Focus 2)。用 `getComputedStyle` 或 `v-show` 的 `display` 判定可见性。

若 happy-dom 下挂 vuedraggable 抛错:在 `mount` 的 `global.stubs` 里用 `draggable: { template: '<div><slot name="item" :element="undefined" /></div>' }` 会丢条目,不可取;改为只 stub `vuedraggable` 的 Sortable 行为不可行——优先直接真实挂载(vuedraggable 渲染插槽不需要真实拖拽 API),确实失败再回报阻塞。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/vue-arco && pnpm exec vitest run src/designer/WidgetsPanel.test.ts`
Expected: FAIL(找不到 `.fb-widgets-panel__group-title` 元素或 chip 无 svg)

- [ ] **Step 3: 改 WidgetsPanel.vue 模板与脚本**

脚本:`const expanded = ref(new Set(['layout', 'field', 'display']))`;`toggleGroup(key)` 用新 Set 替换(保证响应式)。导入 `widgetIcon` 与 `IconCaretDown`。

模板要点:
- 分组标题改为可点行:`<button type="button" class="fb-widgets-panel__group-title" @click="toggleGroup(group.key)">` 内放 `<icon-caret-down class="fb-widgets-panel__caret" :class="{ 'is-collapsed': !expanded.has(group.key) }" />` + 标题文字
- 条目 draggable 外包 `v-show="expanded.has(group.key)"`(v-show 放在 draggable 根元素上,测试断言 display)
- chip 内:`<component :is="widgetIcon(element.type)" class="fb-widget-chip__icon" />` + `{{ element.meta.title ?? element.type }}`;draggable 全部 props 原样保留

- [ ] **Step 4: 改 style.scss**

- `.fb-widgets-panel` 宽度 208px → 240px
- `__group-title`:flex、`cursor: pointer`、`color: var(--color-text-1)`(原 text-3 弱化色取消)、`background: none`、`border: none`、`padding: 6px 8px`、`font-size: 12px`;hover 时 `color: rgb(var(--primary-6))`
- `__caret`:`transition: transform 0.15s`;`.is-collapsed` 时 `transform: rotate(-90deg)`
- `__items`:`display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; padding: 0 8px 8px;`
- `.fb-widget-chip`:删固定 `width: 88px`,改 `display: flex; align-items: center; gap: 4px; min-height: 28px; padding: 4px 8px; font-size: 12px; background: var(--color-fill-2); border: 1px solid var(--color-border-2); border-radius: 4px;`;hover 改实线主色:`color/border-color` → `rgb(var(--primary-6))`,去掉 `border-style: dashed`;`__icon` 14px、`flex-shrink: 0`

- [ ] **Step 5: 跑测试确认通过 + 既有测试全绿**

Run: `cd packages/vue-arco && pnpm exec vitest run src/designer/WidgetsPanel.test.ts` → PASS;`pnpm test`(仓库根)→ 全绿

- [ ] **Step 6: 提交**

```bash
git add packages/vue-arco/src/designer/WidgetsPanel.vue packages/vue-arco/src/designer/WidgetsPanel.test.ts packages/vue-arco/src/style.scss
git commit -m "ui(designer): 控件库图标卡片与分组折叠"
```

### Task 3: 工具栏图标化

**Files:**
- Modify: `packages/vue-arco/src/designer/Toolbar.vue`
- Modify: `packages/vue-arco/src/style.scss`
- Create: `packages/vue-arco/src/designer/Toolbar.test.ts`

**Interfaces:**
- Consumes: 现有 props(`schema/device/handle`)与 emits 不变
- Produces: 无

- [ ] **Step 1: 写失败测试** `Toolbar.test.ts`

handle stub:`{ getSchema: () => schema, validateSchema: () => [], importSchema: () => ({ ok: true, issues: [] }), undo: vi.fn(), redo: vi.fn() }`。

用例:
1. 两个设备按钮(`.fb-design-toolbar__icon-btn`),桌面带 `is-active` 类;点击第二个 emits `update:device` 为 `[['mobile']]`。
2. 点击撤销按钮后 `handle.undo` 被调用一次。
3. 点击预览按钮后 modal 渲染:文本「表单预览」出现(Review Focus 4)。断言用 `await nextTick()` 后 `wrapper.text()` 包含。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/vue-arco && pnpm exec vitest run src/designer/Toolbar.test.ts`
Expected: FAIL(找不到 `.fb-design-toolbar__icon-btn`)

- [ ] **Step 3: 改 Toolbar.vue 模板**

导入 `IconDesktop, IconMobile, IconUndo, IconRedo, IconFullscreen, IconEye, IconCode, IconDelete`。结构:
- 左侧:设备组换为两个手写 `<button type="button" class="fb-design-toolbar__icon-btn" :class="{ 'is-active': device === 'desktop' }" title="桌面">`(icon-desktop / icon-mobile,点按 emit `update:device`);其后 `<span class="fb-design-toolbar__divider" />`;撤销/重做/全屏改为 `a-button size="mini" type="text"` + `#icon` 插槽放图标 + 原生 `title` 属性,回调不变
- 右侧:预览/Schema 改 `a-button size="mini" type="text"` + `#icon`(IconEye / IconCode)保留文字;清空改 IconDelete + 文字,popconfirm 结构原样保留;Schema 错误 tag 原样
- 两个 a-modal 与其余脚本逻辑零改动

- [ ] **Step 4: 改 style.scss**

- `.fb-design-toolbar__icon-btn`:28px 见方、`border: none`、`background: transparent`、`color: var(--color-text-2)`、`border-radius: 4px`、`cursor: pointer`、flex 居中;`.is-active`:`background: rgb(var(--primary-6)); color: #fff`;hover(非激活):`background: var(--color-fill-2)`
- `.fb-design-toolbar__divider`:`width: 1px; height: 16px; background: var(--color-border-2); margin: 0 8px;`

- [ ] **Step 5: 跑测试确认通过**

Run: `cd packages/vue-arco && pnpm exec vitest run src/designer/Toolbar.test.ts` → PASS

- [ ] **Step 6: 提交**

```bash
git add packages/vue-arco/src/designer/Toolbar.vue packages/vue-arco/src/designer/Toolbar.test.ts packages/vue-arco/src/style.scss
git commit -m "ui(designer): 工具栏图标化与设备切换激活态"
```

### Task 4: 属性面板双页签

**Files:**
- Modify: `packages/vue-arco/src/designer/AttributePanel.vue`
- Create: `packages/vue-arco/src/designer/AttributePanel.test.ts`

**Interfaces:**
- Consumes: `designerCanvasKey` 上下文(现签名不变);测试需 provide mock 上下文(全成员:`selectedId: ref<string | null>(null)`、`readonly: ref(false)`、`select/copyNode/removeNode/insertIntoList/removeFromList/moveInList/patchNode/updateFormConfig` 全部 no-op 或 `vi.fn()`)
- Produces: 无

- [ ] **Step 1: 写失败测试** `AttributePanel.test.ts`

schema 含一个字段节点:`{ form: {...}, nodes: [{ id: 'f1', kind: 'field', type: 'input', label: '输入框' } as FormNode] } as FormSchema`。

用例(`mount` 时 `global.provide` 用 `[designerCanvasKey, mockCtx]`,mock 的 `selectedId` 用测试内 `ref` 以便改值):
1. 初始无选中:两个页签头存在(文本「组件设置」「表单设置」),激活项是「表单设置」。
2. `mockCtx.selectedId.value = 'f1'` + `nextTick`:激活项变「组件设置」;面板出现「组件类型」文案。
3. `selectedId.value = null` + `nextTick`:激活项回「表单设置」。
4. 选中态下手动点击「表单设置」页签头(allowed),再置 `selectedId.value = 'f1'`:强制回「组件设置」(Review Focus 3)。

激活判定:从 `findAll('.arco-tabs-tab')` 找 `text()` 匹配的项,断言其 `classes()` 含 `active`(Arco 激活类为 `arco-tabs-tab-active`,用 `some(c => c.includes('active'))` 容错)。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/vue-arco && pnpm exec vitest run src/designer/AttributePanel.test.ts`
Expected: FAIL(页签不存在)

- [ ] **Step 3: 改 AttributePanel.vue**

脚本:`const activeTab = ref<'component' | 'form'>('form')`;`watch(() => canvas.selectedId.value, (id) => { activeTab.value = id ? 'component' : 'form' })`。

模板:删除两处 `fb-attr-panel__title` 行;外层改 `<a-tabs v-model:active-key="activeTab" justify>`:
- `<a-tab-pane key="component" title="组件设置">` 包原「节点属性」整块;无选中时 pane 内显示 `.fb-editor-hint` 提示「点击画布中的节点编辑其属性」
- `<a-tab-pane key="form" title="表单设置">` 包原「表单配置」整块(含 horizontal 布局的条件块与底部提示)
- 内部 `a-form`/`a-divider`/各编辑器结构零改动

- [ ] **Step 4: 跑测试确认通过 + 既有测试全绿**

Run: 同 Step 2 命令 → PASS;`pnpm test`(仓库根)→ 全绿;`cd packages/vue-arco && pnpm typecheck` → 无错误

- [ ] **Step 5: 提交**

```bash
git add packages/vue-arco/src/designer/AttributePanel.vue packages/vue-arco/src/designer/AttributePanel.test.ts
git commit -m "ui(designer): 属性面板组件设置表单设置双页签"
```

### Task 5: 画布圆角、空态弱化与整体验证

**Files:**
- Modify: `packages/vue-arco/src/style.scss`

**Interfaces:**
- Consumes: 无
- Produces: 无

- [ ] **Step 1: 改 style.scss**

- `.fb-designer__paper`:加 `border-radius: 4px`(提出 mobile 专属,mobile 分支只留 `width: 414px; margin: 0 auto;`)
- `.fb-design-canvas__empty`:`color` 由 `--color-text-3` 改 `--color-text-4`

- [ ] **Step 2: 全量验证**

Run: `pnpm test`(根)→ 全绿;`pnpm --filter @tim-form/form-builder-vue-arco typecheck` → 无错误;`pnpm --filter @tim-form/form-builder-vue-arco build` → 成功
若上一条 build 因工作区依赖顺序失败,退回仓库根 `pnpm build` 全量构建。

- [ ] **Step 3: 示例应用视觉核对**

```bash
pnpm build            # 示例消费构建产物(dist),先全量构建
cd examples/vue-arco && pnpm dev   # 打开浏览器设计器页签
```

对照 `docs/add-info/image.png` 逐区域核对:控件库图标卡片/折叠箭头、工具栏设备切换激活态、属性面板双页签、画布圆角空态;拖拽添加控件确认选中/悬浮/复制/删除交互无回归。发现观感偏差(图标形状不贴切、间距)就地微调 style.scss 或换 `es/icon` 里更合适的图标(名字先查目录 `packages/vue-arco/node_modules/@arco-design/web-vue/es/icon/`),每类微调单独提交。

- [ ] **Step 4: 提交**

```bash
git add packages/vue-arco/src/style.scss
git commit -m "ui(designer): 画布圆角与空态文案弱化"
```

---

## Self-Review 记录

- 规格覆盖:spec 四区域 + 图标映射 + 非目标逐条有任务对应(Task 1 图标、Task 2 控件库、Task 3 工具栏、Task 4 页签、Task 5 画布);「不加依赖」「不动逻辑」落在 Global Constraints。
- 步骤可执行性:每步单一动作;CSS 值已钉死;图标名已对照 2.59 实际导出。
- 类型一致:`widgetIcon(type: string): Component` 各任务引用同名;emits/handle 签名保持原样。
- Review Focus 五条均有归属任务与测试(第 5 条为人工自查 + Task 5 typecheck/build 兜底)。

