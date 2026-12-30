# 联动执行器与配置检查 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 渲染器内置联动执行运行时（显隐/禁用/赋值/选项刷新/失效清理），core 补齐 reactions 配置检查（存在性/环/冲突），使 `reactions` 协议从原样读写变为可执行能力。

**Architecture:** 执行器为 `packages/vue/src/renderer/useReactions.ts` 纯组合式函数（不依赖 UI 库）：deep watch 值存储触发同步轮次循环（上限 8 轮），显隐/禁用每轮从基础配置 + 激活联动全量重算，provider 调用集中编排（序号 + AbortController + 失效清理）。视图经 `RendererContext` 新增的三个只读字段消费，4 个选项视图仅机械替换调用参数。core 校验在遍历后统一做引用存在性、依赖图环检测与赋值冲突检查（总是执行，不依赖 `reactionsEnabled`）。

**Tech Stack:** Vue 3.3 组合式 API、Vitest + happy-dom + @vue/test-utils、TS strict。

**Spec:** `docs/superpowers/specs/2026-12-25-linkage-executor-design.md`

## Global Constraints

- 协议类型不动：`ReactionSpec` / `Condition` / `ReactionAction`（`packages/core/src/schema/types.ts:102-116`）已冻结，不得改形状。
- 包分层：执行器在 `packages/vue/src/renderer/`，禁止 import `@tim-form/form-builder-vue-arco` 或任何 Arco 组件。
- 配置检查总是执行（不依赖 `reactionsEnabled`），severity `error`；复用 `SchemaIssueCode.ConfigInvalid`，不新增问题码。
- `setValue` 动作仅常量（表达式独立设计）；仅实际变化才写，reason `'linkage'`。
- `empty` 条件语义与 `required` 一致：`undefined`/`null`/`''`/`[]` 为空，`false`/`0` 视为有值。
- 轮次上限 8；同 target 多条激活：`setVisible(false)` 压过 `setVisible(true)`、`setDisabled(true)` 压过 `setDisabled(false)`；`setVisible(true)` 不覆盖基础 `hidden: true`。
- 隐藏字段（静态与运行时）provider 选项挂载即载（用户确认）；懒加载留待后续。
- 隐藏字段三语义：不渲染、提交校验跳过、值保留。
- TS strict；包 lib ES2020——不得使用 `Array.prototype.at()`。
- 提交规范：`<type>(<scope>): <中文 subject ≤72 字，无句号>`；scope 按包用 `core` / `vue` / `vue-arco`。
- 运行时文案硬编码中文（`services.t` 另有任务）。

## Review Focus

1. **快速切换 provider 触发源**：地区快速改两次 → 旧响应不得落入 options 表、不得触发失效清理。→ Task 3「stale 响应丢弃」测试。
2. **联动互写循环**：A 写 B、B 写 A 的 Schema 已被配置检查拦在保存（Task 1）；运行时对漏网互写做收敛断言（常量赋值必然 ≤2 轮收敛），8 轮上限保留为防御兜底（仅未来表达式扩展可触达，不写不可达用例）。→ Task 2「互写收敛」测试。
3. **条件撤销**：`when` 由真变假 → 显隐/禁用回落基础配置（隐藏字段重新出现），不需要显式反向动作。→ Task 2「条件撤销回落」测试。
4. **运行时隐藏字段**：不渲染（Task 5 DOM 断言）、`validate()` 跳过其校验问题（Task 4）、值保留（Task 4 断言 store 不清）。
5. **含环 / 未知 target / 互斥赋值的 Schema**：`validateSchema` 报 error（设计器 `Toolbar.vue:77` 据此阻止保存）；v1 直通 `migrateSchema` 因此由警告通过变拒绝（预期收紧）。→ Task 1 测试。

---

### Task 1: core — 联动配置检查（存在性 / 环 / 冲突）

**Files:**
- Modify: `packages/core/src/schema/validate.ts`
- Test: `packages/core/src/schema/validate.test.ts`

**Interfaces:**
- Consumes: 现有 `validateSchema(input, options)` 遍历骨架（`validateSchema` 闭包内的 `seenIds`、`validateNode` → `validateReactions`）。
- Produces（无下游代码消费，检查为纯校验行为）: reactions 配置的引用存在性 / 依赖环 / 赋值冲突报 `SchemaIssueCode.ConfigInvalid` 级 error；`reactionsEnabled` 开关不影响本组检查。

实现要点（`validate.ts`）：
- `Ctx` 增加 `reactionRefs: { path: string; spec: Record<string, unknown> }[]`，由 `validateSchema` 闭包创建并注入 `ctx()`；`validateReactions` 在现有结构检查之外把每条合法 reaction（`isPlainObject(r)` 且 watch/actions 是数组）压入 `ctx.reactionRefs`。
- `validateSchema` 在 `input.nodes.forEach(...)` 之后、`return issues` 之前调用新函数 `validateReactionRefs(ctx.reactionRefs, ctx.seenIds, issues)`。
- `validateReactions` 现有结构检查收紧两条：`watch` 必须非空数组且元素全为字符串；`reloadOptions` 动作必须有非空字符串 `providerId`（结构层可判，不依赖全量 id）。
- `validateReactionRefs` 四组检查（全部 `error` + `ConfigInvalid`）：
  1. `watch` 元素与 `actions[].target` 必须命中 `seenIds`（消息含该 id，如 `联动引用了不存在的字段 "x"`）；path 指向违规元素（`.../reactions/0/watch/1`、`.../actions/1/target`）。
  2. `when` 存在时其叶子 `field` 必须出现在本条 `watch` 中；path 指向 `.../reactions/0/when`。
  3. 环检测：有向图边为 `watch 元素 → setValue / reloadOptions 的 target`（`setVisible`/`setDisabled` 不入图）；DFS 找环，命中环时对环上**第一个 reaction**（按声明顺序）报一条 error，path 指向该 reaction（`.../reactions/0`），消息 `联动依赖存在循环：a → b → a`。
  4. 冲突检测：同一 target 在全部 reactions 中出现 ≥2 个 `setValue` 且常量 `value` 深度不等（`JSON.stringify` 比较）→ 对**后出现者**报 error，path 指向该 action；相同常量不报。

- [ ] **Step 1: 写失败测试** — `validate.test.ts` 追加：

```ts
describe('联动配置检查', () => {
  it('watch 空数组 / 元素非字符串报 ConfigInvalid', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: [], actions: [] }] }),
      field('b', { reactions: [{ watch: ['ok', 1], actions: [] }] }),
    ]))
    expect(issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)).toHaveLength(2)
  })

  it('target / watch 引用不存在的字段报 error，path 指向违规元素', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['ghost'], actions: [{ target: 'ghost2', kind: 'setValue', value: 1 }] }] }),
    ]))
    const invalid = issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)
    expect(invalid.map((i) => i.path)).toEqual(['/nodes/0/reactions/0/watch/0', '/nodes/0/reactions/0/actions/0/target'])
  })

  it('when.field 不在 watch 中报 error', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], when: { field: 'c', op: 'eq', value: 1 }, actions: [] }] }),
    ]))
    expect(issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)[0]).toMatchObject({ path: '/nodes/0/reactions/0/when' })
  })

  it('reloadOptions 缺 providerId 报 error', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], actions: [{ target: 'a', kind: 'reloadOptions' }] }] }),
    ]))
    expect(codes(issues)).toContain(SchemaIssueCode.ConfigInvalid)
  })

  it('依赖环报 error，path 指向环上第一个 reaction', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], actions: [{ target: 'a', kind: 'setValue', value: 1 }] }] }),
      field('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setValue', value: 2 }] }] }),
    ]))
    const cycle = issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid && i.message.includes('循环'))
    expect(cycle).toHaveLength(1)
    expect(cycle[0]?.path).toBe('/nodes/0/reactions/0')
  })

  it('setVisible/setDisabled 不参与环检测', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], actions: [{ target: 'a', kind: 'setVisible', value: false }] }] }),
      field('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setVisible', value: false }] }] }),
    ]))
    expect(issues.filter((i) => i.message.includes('循环'))).toHaveLength(0)
  })

  it('同一 target 不同常量 setValue 报冲突（相同常量不报）', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [
        { watch: ['b'], actions: [{ target: 'c', kind: 'setValue', value: 1 }] },
        { watch: ['b'], when: { field: 'b', op: 'eq', value: 2 }, actions: [{ target: 'c', kind: 'setValue', value: 2 }] },
      ] }),
      field('b'),
      field('c'),
    ]))
    const conflict = issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid && i.message.includes('冲突'))
    expect(conflict).toHaveLength(1)
    expect(conflict[0]?.path).toBe('/nodes/0/reactions/1/actions/0')
    expect(validateSchema(schema([
      field('a', { reactions: [
        { watch: ['b'], actions: [{ target: 'c', kind: 'setValue', value: 1 }] },
        { watch: ['b'], actions: [{ target: 'c', kind: 'setValue', value: 1 }] },
      ] }),
      field('b'),
      field('c'),
    ])).some((i) => i.message.includes('冲突'))).toBe(false)
  })

  it('检查不受 reactionsEnabled 影响（缺省与 true 均报，能力警告独立并存）', () => {
    const nodes = [field('a', { reactions: [{ watch: ['ghost'], actions: [] }] })]
    expect(validateSchema(schema(nodes), { reactionsEnabled: true }).filter((i) => i.code === SchemaIssueCode.ConfigInvalid)).toHaveLength(1)
    const bare = validateSchema(schema(nodes))
    expect(bare.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)).toHaveLength(1)
    expect(bare.some((i) => i.code === SchemaIssueCode.CapabilityReactionsDisabled)).toBe(true)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/core && pnpm vitest run src/schema/validate.test.ts`
Expected: FAIL（存在性 / 环 / 冲突用例未拦截；watch 非空检查缺失）

- [ ] **Step 3: 实现** — 按「实现要点」改 `validate.ts`（Ctx 加 `reactionRefs`、`validateReactions` 收紧 + 收集、新增 `validateReactionRefs`）。

- [ ] **Step 4: 跑全绿** — `cd packages/core && pnpm vitest run`，预期 PASS（既有用例不受影响；`reactionsEnabled` 能力警告用例保持原语义）。

- [ ] **Step 5: 提交**

```bash
git add packages/core/src/schema/validate.ts packages/core/src/schema/validate.test.ts
git commit -m "feature(core): 联动配置检查存在性环检测与赋值冲突"
```

### Task 2: vue — useReactions 核心（条件求值 + 轮次收敛 + 显隐/禁用/赋值）

**Files:**
- Create: `packages/vue/src/renderer/useReactions.ts`
- Test: `packages/vue/src/renderer/useReactions.test.ts`（新建）

**Interfaces:**
- Consumes: `collectFields(nodes)`（core registry，含布局内字段）；`Condition` / `ReactionAction` / `ReactionSpec` / `FormValues`（core 协议类型）。
- Produces（Task 3 / Task 4 依赖，签名固定）:

```ts
export interface ReactionRuntimeOptions {
  /** Schema 取值函数（Schema 替换时经 watch 触发 reset 重建）。 */
  schema: () => FormSchema
  /** 响应式值存储（渲染器 `store`，deep watch 触发轮次）。 */
  values: FormValues
  /** 渲染器 `setValue`（执行器写值唯一通道，reason 固定 `'linkage'`）。 */
  setValue: (id: string, value: unknown, reason?: ValueChangeReason) => void
  /** 宿主服务（provider 表；Task 3 使用）。 */
  services: FormServices
  /** 轮次上限，缺省 8。 */
  maxRounds?: number
}

export interface ReactionRuntime {
  /** 激活的 setVisible(false) 目标集合（hide-wins；视图/NodeView 只读）。 */
  reactionHidden: Ref<Set<string>>
  /** 激活的 setDisabled(true) 目标集合（disable-wins；视图只读）。 */
  reactionDisabled: Ref<Set<string>>
  /** provider 源字段选项表（Task 3 填充；Task 2 先返回空对象占位）。 */
  fieldOptions: Record<string, FieldOptionsRuntime>
  /** Schema 替换时调用：abort 在飞请求、重建 provider 表、重跑一轮。 */
  reset(): void
  /** 卸载时调用：abort 全部在飞请求并停止 watch。 */
  stop(): void
}

export function useReactions(options: ReactionRuntimeOptions): ReactionRuntime

/** 条件求值（导出供单测直测）：eq/ne 严格相等比较；in 为 value 数组 includes；empty 见 Global Constraints。 */
export function evalCondition(cond: Condition, values: FormValues): boolean
```

`FieldOptionsRuntime` 类型在 Task 3 定义于 `context.ts` 并在此导入；Task 2 中 `fieldOptions` 固定返回 `{}`。

实现要点：
- `evalCondition`：叶子按 `op` 求值；`empty` 判空逻辑本地实现（与 `values.ts` 的 `isEmptyValue` 同语义，不导出 core 内部函数）；`all`/`any` 递归；`values[field]` 为 `undefined` 时叶子按空值参与比较，不报错。
- reaction 收集：`collectFields(options.schema().nodes)` 过滤 `reactions?.length` 的字段；每次 `runAll` 时重新收集（Schema 可能已变）。
- **轮次算法（本计划唯一直接给定的算法）**：

```ts
const runAll = (firstChanged: Set<string> | undefined): void => {
  const firedReloads = new Set<string>() // Task 3 使用：一次 runAll 内 target+providerId 去重
  let written: Set<string> | undefined = firstChanged
  for (let round = 1; round <= max; round++) {
    const applied = applyRound(written, firedReloads)
    if (applied.size === 0) return
    written = applied
  }
  console.warn(`[form-builder] 联动传播超过 ${max} 轮，已停止应用后续赋值`)
}

/** 一轮：收集 reactions → 求值激活态 → 全量重算两个集合 → 应用动作；返回实际发生变化的键集（setValue 写入 + 集合差集），空集 = 收敛。 */
```

  - 集合全量重算：`nextHidden = 所有激活 reaction 中 setVisible(false) 的 target 并集`（hide-wins：同 target 同时有 false/true 激活时在集合内）；`nextDisabled` 同理取 `setDisabled(true)`。与上一轮值做差集，有变化记入 `applied` 并整体替换 `ref.value`（`new Set(...)` 触发响应）。
  - setValue：`values[target] !== value` 时才调用 `setValue(target, value, 'linkage')` 并记入 `applied`；每条动作独立调用（不合并发事件，host 收到逐字段增量——固定决策）。
  - reloadOptions：本任务仅收集候选（`target` + `providerId` 去重后调用 `fireReload`），`fireReload` 本任务为空实现，Task 3 替换。
  - 激活判定：`when === undefined` 恒真；否则 `evalCondition(when, values)`。reload 的触发限定（新建激 or watch ∩ changed）在 Task 3 与 `fireReload` 一并落地，本任务 reload 候选收集可先按「激活即候选」。
- 触发：`watch(options.values, () => runAll(undefined), { deep: true })`（Vue 批处理合并同一 tick 的多次写入，满足「同一轮合并更新」）；初始化在 `useReactions` 调用时同步执行一次 `runAll(undefined)`（调用点在 `fillDefaults` 之后，条件可见默认值）。
- Schema watch 由**调用方**（Task 4 的 `useFormRenderer`）负责：`watch(() => props.schema, () => rt.reset())`；`reset()` 内部：`stopAll`（Task 3）→ 重跑初始化轮。
- 生命周期：`if (getCurrentScope()) onScopeDispose(stop)`；`stop()` 调 `effectScope.stop()`（watch 存于 `effectScope` 内）。

- [ ] **Step 1: 写失败测试** — `useReactions.test.ts`（直接调用组合式函数，无需组件宿主；`values` 用 `reactive({})`）：

```ts
import { describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import { collectFields } from '@tim-form/form-builder-core'
import { evalCondition, useReactions } from './useReactions.js'
import type { FieldNode, FormSchema } from '@tim-form/form-builder-core'

const field = (id: string, extra: Record<string, unknown> = {}): FieldNode =>
  ({ kind: 'field', id, type: 'input', ...extra }) as FieldNode
const schema = (nodes: FieldNode[]): FormSchema =>
  ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes }) as unknown as FormSchema

describe('evalCondition', () => {
  const values = { s: 'x', n: 0, f: false, e: '', arr: [], nil: null }
  it('eq/ne 严格比较；in 数组成员；empty 判空（false/0 有值）', () => {
    expect(evalCondition({ field: 's', op: 'eq', value: 'x' }, values)).toBe(true)
    expect(evalCondition({ field: 's', op: 'ne', value: 'x' }, values)).toBe(false)
    expect(evalCondition({ field: 's', op: 'in', value: ['x', 'y'] }, values)).toBe(true)
    expect(evalCondition({ field: 'n', op: 'empty' }, values)).toBe(false)
    expect(evalCondition({ field: 'f', op: 'empty' }, values)).toBe(false)
    expect(evalCondition({ field: 'e', op: 'empty' }, values)).toBe(true)
    expect(evalCondition({ field: 'arr', op: 'empty' }, values)).toBe(true)
    expect(evalCondition({ field: 'nil', op: 'empty' }, values)).toBe(true)
    expect(evalCondition({ field: 'ghost', op: 'empty' }, values)).toBe(true)
  })
  it('all/any 递归组合', () => {
    const cond = { all: [{ field: 's', op: 'eq' as const, value: 'x' }, { any: [{ field: 'n', op: 'eq' as const, value: 1 }, { field: 'f', op: 'eq' as const, value: false }] }] }
    expect(evalCondition(cond, values)).toBe(true)
  })
})

describe('轮次与状态', () => {
  const setup = (nodes: FieldNode[], maxRounds?: number) => {
    const values = reactive<Record<string, unknown>>({})
    // 模拟渲染器 fillDefaults：条件在初始化轮即可见默认值
    for (const f of collectFields(nodes)) {
      if (f.defaultValue !== undefined) values[f.id] = f.defaultValue
    }
    const setValue = vi.fn((id: string, value: unknown, reason?: string) => { values[id] = value })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: {}, maxRounds })
    return { values, setValue, rt }
  }

  it('初始化执行一轮：when 为真 → target 进入隐藏/禁用集合', () => {
    const nodes = [
      field('a', { defaultValue: 'hide' }),
      field('b', { reactions: [{ watch: ['a'], when: { field: 'a', op: 'eq', value: 'hide' }, actions: [{ target: 'c', kind: 'setVisible', value: false }] }] }),
      field('c'),
    ]
    const { rt } = setup(nodes)
    expect(rt.reactionHidden.value.has('c')).toBe(true)
  })

  it('条件撤销回落：when 由真变假后集合清空（全量重算语义）', async () => {
    const nodes = [
      field('b', { defaultValue: 'x' }),
      field('c', { reactions: [{ watch: ['b'], when: { field: 'b', op: 'eq', value: 'x' }, actions: [{ target: 'c', kind: 'setVisible', value: false }] }] }),
    ]
    const { values, rt } = setup(nodes)
    expect(rt.reactionHidden.value.has('c')).toBe(true)
    values['b'] = 'changed'
    await nextTick()
    expect(rt.reactionHidden.value.has('c')).toBe(false)
  })

  it('hide-wins / disable-wins：同 target 反向动作并存时保守优先', () => {
    const nodes = [
      field('b'),
      field('c', { reactions: [
        { watch: ['b'], actions: [{ target: 'c', kind: 'setVisible', value: false }, { target: 'c', kind: 'setDisabled', value: false }] },
        { watch: ['b'], actions: [{ target: 'c', kind: 'setVisible', value: true }, { target: 'c', kind: 'setDisabled', value: true }] },
      ] }),
    ]
    const { rt } = setup(nodes)
    expect(rt.reactionHidden.value.has('c')).toBe(true)
    expect(rt.reactionDisabled.value.has('c')).toBe(true)
  })

  it('setValue 仅实际变化才写且 reason 为 linkage', () => {
    const nodes = [
      field('b', { defaultValue: 'x' }),
      field('c', { defaultValue: 'y', reactions: [{ watch: ['b'], actions: [{ target: 'c', kind: 'setValue', value: 'y' }] }] }),
    ]
    const { setValue } = setup(nodes)
    expect(setValue).not.toHaveBeenCalled()
  })

  it('联动写值传播：watch 目标被联动改写后触发下一条联动', async () => {
    const nodes = [
      field('a', { defaultValue: 'go' }),
      field('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setValue', value: 'B2' }] }] }),
      field('c', { reactions: [{ watch: ['b'], when: { field: 'b', op: 'eq', value: 'B2' }, actions: [{ target: 'c', kind: 'setDisabled', value: true }] }] }),
    ]
    const { rt } = setup(nodes)
    expect(rt.reactionDisabled.value.has('c')).toBe(true)
    expect(rt.reactionHidden.value.size).toBe(0)
  })

  it('互写循环常量赋值自然收敛：不 warn、状态稳定（上限为防御兜底）', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const nodes = [
      field('a', { defaultValue: 1, reactions: [{ watch: ['b'], actions: [{ target: 'a', kind: 'setValue', value: 1 }] }] }),
      field('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setValue', value: 2 }] }] }),
    ]
    const { values, rt } = setup(nodes)
    await nextTick()
    expect(values['b']).toBe(2)
    expect(rt.reactionHidden.value.size).toBe(0)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/vue && pnpm vitest run src/renderer/useReactions.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现** — `useReactions.ts` 按上述接口与轮次算法落地；`FieldOptionsRuntime` 导入放 Task 3 接入时补（本任务先 `import type` 占位注释或临时本地声明 `// Task 3 接入 context.ts 后改为统一导入`，以 typecheck 通过为准——推荐：本任务在 `context.ts` 一并声明 `FieldOptionsRuntime` 并挂到 `RendererContext` 之外的独立导出，避免两次改动）。

- [ ] **Step 4: 跑全绿** — `cd packages/vue && pnpm vitest run`，预期 PASS。

- [ ] **Step 5: 提交**

```bash
git add packages/vue/src/renderer/useReactions.ts packages/vue/src/renderer/useReactions.test.ts packages/vue/src/renderer/context.ts
git commit -m "feature(vue): 联动执行器条件求值与轮次收敛核心"
```

### Task 3: vue — useReactions provider 编排（选项表 / reload / stale / 失效清理）

**Files:**
- Modify: `packages/vue/src/renderer/context.ts`（新增 `FieldOptionsRuntime` 类型导出；`RendererContext` 三字段挂载在 Task 4，本任务只加类型）
- Modify: `packages/vue/src/renderer/useReactions.ts`
- Test: `packages/vue/src/renderer/useReactions.test.ts`（追加）

**Interfaces:**
- Consumes: Task 2 的 `useReactions` / `ReactionRuntime`；`FormServices['providers']`（`services.ts:37`）；协议 `DataSourceSpec` / `DataSourceOption`。
- Produces（Task 4 依赖）: `ReactionRuntime.fieldOptions` 实表填充；类型 `FieldOptionsRuntime`：

```ts
/** provider 源字段的集中选项运行时状态（context.ts 导出；RendererContext 在 Task 4 挂载）。 */
export interface FieldOptionsRuntime {
  options: Ref<DataSourceOption[]>
  loading: Ref<boolean>
  /** 最近一次 provider 调用失败原因（未注册 / 调用 reject）；成功或新请求发起时清空。 */
  error: Ref<string | undefined>
}
```

实现要点：
- `fieldOptions` 表填充：`collectFields(schema)` 收集 `source?.kind === 'provider'` 的字段，为每个字段建 entry（**含隐藏字段**，挂载即载）；已存在 entry 保持对象身份（Schema 替换不重建，只重置状态）。
- **统一请求管线** `load(fieldId, spec)`：初载与 reload 共用——

```ts
const seq: Record<string, number> = {}
const inflight = new Map<string, AbortController>()
async function load(fieldId: string, providerId: string, params: JsonObject): Promise<void> {
  const entry = fieldOptions[fieldId]
  const provider = options.services.providers?.[providerId]
  if (!provider) { entry.error.value = `provider "${providerId}" 未注册`; return } // 反目标：不留静默
  const n = (seq[fieldId] ?? 0) + 1; seq[fieldId] = n
  const controller = new AbortController(); inflight.set(fieldId, controller)
  entry.loading.value = true; entry.error.value = undefined
  try {
    const res = await provider(params ?? {}, JSON.parse(JSON.stringify(options.values)) as FormValues, controller.signal)
    if (seq[fieldId] !== n) return                       // 过期：不落表、不清理
    entry.options.value = Array.isArray(res) ? (res as unknown as DataSourceOption[]) : []
    cleanupInvalid(fieldId, entry.options.value)
  } catch {
    if (seq[fieldId] !== n) return                       // 过期失败同样丢弃
    entry.error.value = `provider "${providerId}" 调用失败`  // 保留上次有效选项；console.warn 同步记录
    console.warn(`[form-builder] ${entry.error.value}`)
  } finally {
    if (seq[fieldId] === n) entry.loading.value = false
  }
}
```

- **失效清理** `cleanupInvalid(fieldId, optionsList)`：收集合法值集（`DataSourceOption` 树含 `children` 递归，值按严格相等）；`node.props.multiple === true` 且当前值为数组 → 过滤保留合法项（长度变化才写）；否则当前值非空且不在合法集 → `setValue(fieldId, undefined, 'linkage')`。经渲染器 `setValue(undefined)` 删键（Task 4 落地该语义）。
- **reload 触发限定**（替换 Task 2 的「激活即候选」）：每条 reaction 维护上一轮激活态，`prevActive` 在构造 / `reset` 时**初始化为全真**（配合表填充后的独立初载，避免 init 轮「新建激」与初载双发）。含 `reloadOptions` 的 reaction 仅当「本轮新建激（prevActive=false → active）」**或**「持续激活且 `watch` 命中本轮 changed 键集」才发；`firedReloads`（`target + providerId`）在一次 `runAll` 内去重。初载在表填充后对所有 provider 字段立即 `load` 一次（不走 reaction 限定）。
- `reset()`：全部 `inflight` `controller.abort()` → 清空 → 表状态重置（`options=[]`/`loading=false`/`error=undefined`）→ 重建表（新字段补 entry）→ 初载 → `runAll(undefined)`。`stop()`：abort 全部 + `effectScope.stop()`。
- `JSON.parse(JSON.stringify(...))` 快照为协议要求（提供器接收当前值快照，防执行器写历史引用）。

- [ ] **Step 1: 写失败测试**（追加；deferred 工厂控制 provider 时序）：

```ts
const deferredProvider = () => {
  const calls: { params: unknown; values: unknown; signal: AbortSignal }[] = []
  const deferreds: { p: Promise<unknown>; resolve: (v: unknown) => void; reject: (e: Error) => void }[] = []
  const provider = vi.fn((params: unknown, values: unknown, signal: AbortSignal) => {
    calls.push({ params, values, signal })
    let resolve!: (v: unknown) => void; let reject!: (e: Error) => void
    const p = new Promise((res, rej) => { resolve = res; reject = rej })
    deferreds.push({ p, resolve, reject })
    return p
  })
  return { provider, calls, deferreds }
}
const providerNode = (id: string, extra: Record<string, unknown> = {}): FieldNode =>
  field(id, { source: { kind: 'provider', providerId: 'p1' }, ...extra })

describe('provider 编排', () => {
  it('初载：provider 字段挂载即调（含隐藏字段），options 落表', async () => {
    const dp = deferredProvider()
    const nodes = [
      providerNode('city', { hidden: true }),
      field('b'),
    ]
    const values = reactive<Record<string, unknown>>({})
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.provider } } })
    expect(rt.fieldOptions['city']!.loading.value).toBe(true)
    dp.deferreds[0]!.resolve([{ label: '甲', value: 1 }])
    await Promise.resolve()
    expect(rt.fieldOptions['city']!.options.value).toEqual([{ label: '甲', value: 1 }])
    expect(rt.fieldOptions['city']!.loading.value).toBe(false)
  })

  it('reloadOptions：watch 变化且激活 → 再次调用并落表', async () => {
    const dp = deferredProvider()
    const nodes = [
      field('region', { defaultValue: 'r1' }),
      providerNode('city', { reactions: [{ watch: ['region'], actions: [{ target: 'city', kind: 'reloadOptions', providerId: 'p1' }] }] }),
    ]
    // 初载 + region 变化各一次 → provider 至少 2 次调用
    const values = reactive<Record<string, unknown>>({ region: 'r1' })
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v })
    useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.provider } } })
    await Promise.resolve()
    dp.deferreds.forEach((d) => d.resolve([]))
    await Promise.resolve()
    const before = dp.calls.length
    values['region'] = 'r2'
    await nextTick()
    await Promise.resolve()
    expect(dp.calls.length).toBeGreaterThan(before)
  })

  it('stale 丢弃：旧响应后到不落表、不触发失效清理', async () => {
    const dp = deferredProvider()
    const nodes = [
      field('region', { defaultValue: 'r1' }),
      providerNode('city', { defaultValue: 'old', reactions: [{ watch: ['region'], actions: [{ target: 'city', kind: 'reloadOptions', providerId: 'p1' }] }] }),
    ]
    const values = reactive<Record<string, unknown>>({ region: 'r1', city: 'old' })
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.provider } } })
    await Promise.resolve()
    values['region'] = 'r2'      // 第二次请求（seq=2）
    await nextTick()
    await Promise.resolve()
    dp.deferreds[1]!.resolve([{ label: '新', value: 'new' }])  // 新响应先回
    await Promise.resolve()
    dp.deferreds[0]!.resolve([{ label: '旧', value: 'gone' }]) // 旧响应后到（seq=1 < 2）
    await Promise.resolve()
    expect(rt.fieldOptions['city']!.options.value).toEqual([{ label: '新', value: 'new' }])
    expect(setValue).not.toHaveBeenCalled() // 旧响应不得触发清理
  })

  it('reset / stop：abort 在飞请求，resolve 不落表', async () => {
    const dp = deferredProvider()
    const nodes = [providerNode('city')]
    const values = reactive<Record<string, unknown>>({})
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.provider } } })
    rt.stop()
    dp.deferreds[0]!.resolve([{ label: '甲', value: 1 }])
    await Promise.resolve()
    expect(dp.calls[0]!.signal.aborted).toBe(true)
    expect(rt.fieldOptions['city']!.options.value).toEqual([])
  })

  it('失败保留上次选项并记录 error；未注册 providerId 记 error', async () => {
    const dp = deferredProvider()
    const nodes = [
      providerNode('ok', { defaultValue: 'keep' }),
      providerNode('ghost', { source: { kind: 'provider', providerId: 'nope' } as FieldNode['source'] }),
    ]
    const values = reactive<Record<string, unknown>>({})
    const setValue = vi.fn((id: string, v: unknown) => { values[id] = v })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.provider } } })
    await Promise.resolve()
    expect(rt.fieldOptions['ghost']!.error.value).toContain('未注册')
    dp.deferreds[0]!.resolve([{ label: '旧', value: 'keep' }])
    await Promise.resolve()
    dp.provider.mockImplementationOnce(() => Promise.reject(new Error('boom')))
    values['x'] = 1 // 任意值变化触发一次 reload 场景复杂；直接再发一次：改用 reset 重发初载
    rt.reset()
    await Promise.resolve()
    dp.deferreds[dp.deferreds.length - 1]!.reject(new Error('x'))
    await Promise.resolve()
    expect(rt.fieldOptions['ok']!.error.value).toContain('调用失败')
    expect(rt.fieldOptions['ok']!.options.value).toEqual([{ label: '旧', value: 'keep' }])
  })

  it('失效清理：单选值不在新选项 → setValue(undefined, linkage)；多选逐项过滤', async () => {
    const dp = deferredProvider()
    const nodes = [
      providerNode('city', { defaultValue: 'gone' }),
      providerNode('tags', { props: { multiple: true }, defaultValue: ['keep', 'gone'] }),
    ]
    const values = reactive<Record<string, unknown>>({ city: 'gone', tags: ['keep', 'gone'] })
    const setValue = vi.fn((id: string, v: unknown, reason?: string) => { values[id] = v })
    const rt = useReactions({ schema: () => schema(nodes), values, setValue, services: { providers: { p1: dp.provider } } })
    await Promise.resolve()
    dp.deferreds.forEach((d) => d.resolve([{ label: '甲', value: 'keep' }]))
    await Promise.resolve()
    expect(setValue).toHaveBeenCalledWith('city', undefined, 'linkage')
    expect(values['tags']).toEqual(['keep'])
  })
})
```

  注：失败用例中「触发再次 load」用 `rt.reset()` 重放初载，避免为 reload 限定拼装场景。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/vue && pnpm vitest run src/renderer/useReactions.test.ts`
Expected: FAIL（`fieldOptions` 恒为空对象、reload 不触发）

- [ ] **Step 3: 实现** — `context.ts` 导出 `FieldOptionsRuntime`；`useReactions.ts` 按上述要点落地管线 / 清理 / reload 限定 / reset / stop。

- [ ] **Step 4: 跑全绿** — `cd packages/vue && pnpm vitest run`，预期 PASS（Task 2 用例不受影响）。

- [ ] **Step 5: 提交**

```bash
git add packages/vue/src/renderer/context.ts packages/vue/src/renderer/useReactions.ts packages/vue/src/renderer/useReactions.test.ts
git commit -m "feature(vue): 联动执行器选项刷新编排与失效清理"
```

### Task 4: vue — 渲染器接线（context / 执行器集成 / NodeView / 校验过滤）

**Files:**
- Modify: `packages/vue/src/renderer/context.ts`（`RendererContext` 三新字段 + `useFieldOptions(node)`）
- Modify: `packages/vue/src/renderer/useFormRenderer.ts`
- Modify: `packages/vue/src/renderer/NodeView.ts`
- Modify: `packages/vue/src/designer/useFormDesigner.ts`（画布桩补三字段）
- Modify: `packages/vue/src/index.ts`（导出）
- Test: `packages/vue/src/renderer/useFormRenderer.test.ts`（追加）

**Interfaces:**
- Consumes: Task 3 `useReactions` 全量；`RendererContext`（现有形状）。
- Produces: `RendererContext` 新增三个**必选**字段（上传任务先例：接口加必选、`useFormDesigner` 桩同步补齐）：

```ts
// context.ts RendererContext 追加：
/** 联动运行时：被 setVisible(false) 命中的字段集合（执行器维护，NodeView/validate 只读）。 */
reactionHidden: Ref<Set<string>>
/** 联动运行时：被 setDisabled(true) 命中的字段集合（视图只读，与 formDisabled / node.disabled 合并）。 */
reactionDisabled: Ref<Set<string>>
/** provider 源字段集中选项表（执行器维护；无执行器的上下文传空对象，useFieldOptions 自带回退）。 */
fieldOptions: Record<string, FieldOptionsRuntime>
```

`useFieldOptions` 签名改为 `useFieldOptions(node: FieldNode): FieldOptionsState`：`source.kind === 'static'` 走现有直取路径不变；`provider` 改为 `ctx.fieldOptions[node.id] ?? 本地回退 entry`（回退 entry = 本函数内新建的一次性 refs，覆盖设计器画布 `fieldOptions: {}` 场景，行为等同现状空选项）。

实现要点：
- `useFormRenderer.ts`：`setValue` 定义之后、`context` 之前创建执行器：

```ts
const reactions = useReactions({ schema: () => props.schema, values: store, setValue, services: props.services ?? {} })
```

  - `setValue` 语义补一条：`value === undefined` → `delete store[id]`（联动清理删键；视图传 undefined 清空同步受益）。
  - Schema 替换：`watch(() => props.schema, () => reactions.reset())`（引用比较即可，设计器替换整对象）。
  - `validate()`：上传检查循环之后、`fieldIds` 过滤之前插入 `list = list.filter((issue) => !reactions.reactionHidden.value.has(issue.fieldId))`（运行时隐藏跳过校验；静态隐藏已由 `validateValues` 过滤）。
  - `context` 对象补三字段：`reactionHidden: reactions.reactionHidden`、`reactionDisabled: reactions.reactionDisabled`、`fieldOptions: reactions.fieldOptions`。
  - 卸载由 `useReactions` 内 `onScopeDispose(stop)` 承担（`FormRenderer.vue` setup 调用链内有效），渲染器不再重复注册。
- `NodeView.ts` 渲染闭包内隐藏判断合并：`if (!ctx.showHidden && (('hidden' in node && node.hidden === true) || ctx.reactionHidden.value.has(node.id))) return null`。
- `useFormDesigner.ts` 画布桩：`reactionHidden: shallowRef(new Set<string>())`、`reactionDisabled: shallowRef(new Set<string>())`、`fieldOptions: {}`（画布无执行器，provider 字段维持现状空选项）。
- `index.ts`：导出 `useReactions`、`type ReactionRuntime`、`type FieldOptionsRuntime`（`context` 行与 renderer 行各补）。

- [ ] **Step 1: 写失败测试**（追加到 `useFormRenderer.test.ts`；现有 Host/StatusProbe 宿主复用）：

```ts
describe('联动运行时接线', () => {
  const reactiveNode = (id: string, extra: Record<string, unknown> = {}): FieldNode =>
    ({ kind: 'field', id, type: 'input', label: id, ...extra }) as FieldNode

  it('联动赋值经 setValue 写入 store，reason linkage，事件按字段发出', async () => {
    const wrapper = mount(Host, {
      props: {
        schema: schema([
          reactiveNode('a', { defaultValue: 'go' }),
          reactiveNode('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setValue', value: 'B2' }] }] }),
        ]),
        modelValue: {},
      },
    })
    await nextTick()
    expect(renderer!.getValues()['b']).toBe('B2')
    const changes = wrapper.emitted('change') ?? []
    const linkage = changes.find((e) => (e[0] as { fieldId?: string }).fieldId === 'b')
    expect((linkage?.[0] as { reason?: string }).reason).toBe('linkage')
  })

  it('validate 过滤运行时隐藏字段的校验问题；值保留', async () => {
    const wrapper = mount(Host, {
      props: {
        schema: schema([
          reactiveNode('a', { defaultValue: 'hide' }),
          reactiveNode('b', { required: true, reactions: [{ watch: ['a'], when: { field: 'a', op: 'eq', value: 'hide' }, actions: [{ target: 'b', kind: 'setVisible', value: false }] }] }),
        ]),
        modelValue: { b: 'kept' },
      },
    })
    await nextTick()
    const result = await renderer!.validate()
    expect(result.valid).toBe(true) // b 必填但被联动隐藏 → 跳过
    expect(renderer!.getValues()['b']).toBe('kept') // 保留语义：隐藏不清值
    wrapper.setProps({ modelValue: { a: 'show', b: '' } }) // 受控 assign 覆盖 b 为空串 → 撤销显隐后必填生效
    await nextTick()
    const after = await renderer!.validate()
    expect(after.valid).toBe(false) // 条件撤销 → 必填恢复生效（'' 为空值）
    expect(after.issues[0]).toMatchObject({ fieldId: 'b', code: 'rule.required' })
  })

  it('setValue(undefined) 删除键而非留 undefined', async () => {
    const wrapper = mount(Host, { props: { schema: schema([reactiveNode('a', { defaultValue: 'x' })]), modelValue: { a: 'y' } } })
    ctx!.setValue('a', undefined)
    await nextTick()
    expect(Object.keys(renderer!.getValues())).not.toContain('a')
  })
})
```

  注：Host 现有 props 声明 `services` 可选；联动用例不传 services 走缺省 `{}`。`modelValue: { a: 'show' }` 触发受控同步 → `Object.assign(store)` → deep watch → `runAll`（撤显）。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/vue && pnpm vitest run src/renderer/useFormRenderer.test.ts`
Expected: FAIL（RendererContext 缺字段 → typecheck/挂载失败；联动不生效）

- [ ] **Step 3: 实现** — 按上述要点改四个文件 + `index.ts` 导出；`useFieldOptions` 签名变更同步修复包内既有调用（如有）。

- [ ] **Step 4: 跑全绿** — `cd packages/vue && pnpm vitest run && pnpm typecheck`，预期 PASS（vue 包 typecheck 独立通过）。

- [ ] **Step 5: 提交**

```bash
git add packages/vue/src/renderer/context.ts packages/vue/src/renderer/useFormRenderer.ts packages/vue/src/renderer/NodeView.ts packages/vue/src/designer/useFormDesigner.ts packages/vue/src/index.ts packages/vue/src/renderer/useFormRenderer.test.ts
git commit -m "feature(vue): 渲染器接入联动运行时与隐藏校验过滤"
```

### Task 5: vue-arco — 视图机械替换 + reactionsEnabled + 集成回归

**Files:**
- Modify: `packages/vue-arco/src/views/fields/select-view.vue`、`radio-view.vue`、`checkbox-view.vue`、`cascader-view.vue`（各 1 行）
- Modify: `packages/vue-arco/src/designer/FormDesigner.vue`（1 行）
- Modify: `examples/vue-arco/src/App.vue`（1 行）
- Test: `packages/vue-arco/src/form-renderer/reactions.test.ts`（新建）

**Interfaces:**
- Consumes: Task 4 的 `RendererContext` 三字段与 `useFieldOptions(node)` 新签名（`@tim-form/form-builder-vue` 导出）。
- Produces: 无（消费端收口）。

实现要点：
- 4 个选项视图：`useFieldOptions(props.node.source)` → `useFieldOptions(props.node)`（机械替换，`options`/`loading` 解构不变）。
- `FormDesigner.vue:43`：`validateSchema(value as FormSchema)` → `validateSchema(value as FormSchema, { reactionsEnabled: true })`（设计器配套内置执行器，消除误告警）。
- `examples/vue-arco/src/App.vue:19`：同上补 `{ reactionsEnabled: true }`（示例渲染走 FormRenderer）。
- `scripts/verify-consumption.mjs` **不动**（仅导入冒烟，无 reactions Schema 无告警噪音）。

- [ ] **Step 1: 写失败测试** — `reactions.test.ts`（挂真实 `FormRenderer`，模式参照 `validate.test.ts` / `blur.test.ts`）：

```ts
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import FormRenderer from './FormRenderer.vue'
import type { FieldNode, FormSchema } from '@tim-form/form-builder-vue'

const field = (id: string, extra: Record<string, unknown> = {}): FieldNode =>
  ({ kind: 'field', id, type: 'input', label: id, ...extra }) as FieldNode
const schema = (nodes: FieldNode[]): FormSchema =>
  ({ schemaVersion: 1, form: { layout: 'vertical' }, nodes }) as unknown as FormSchema
const hideB: FieldNode = field('b', {
  reactions: [{ watch: ['a'], when: { field: 'a', op: 'eq', value: 'hide' }, actions: [{ target: 'b', kind: 'setVisible', value: false }] }],
})

describe('联动端到端', () => {
  it('setVisible(false) → 目标视图从 DOM 消失；条件撤销后恢复', async () => {
    const wrapper = mount(FormRenderer, { props: { schema: schema([field('a', { defaultValue: 'hide' }), hideB]), modelValue: {} } })
    await nextTick()
    expect(wrapper.find('[data-fb-field="b"]').exists()).toBe(false)
    await wrapper.setProps({ modelValue: { a: 'show' } })
    await nextTick()
    expect(wrapper.find('[data-fb-field="b"]').exists()).toBe(true)
  })

  it('基础 hidden 与 setVisible(true) 并存仍隐藏', async () => {
    const wrapper = mount(FormRenderer, {
      props: {
        schema: schema([field('a'), field('b', { hidden: true, reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setVisible', value: true }] }] })]),
        modelValue: {},
      },
    })
    await nextTick()
    expect(wrapper.find('[data-fb-field="b"]').exists()).toBe(false)
  })

  it('setDisabled(true) → 控件禁用', async () => {
    const wrapper = mount(FormRenderer, {
      props: {
        schema: schema([field('a', { defaultValue: 'on' }), field('b', { reactions: [{ watch: ['a'], when: { field: 'a', op: 'eq', value: 'on' }, actions: [{ target: 'b', kind: 'setDisabled', value: true }] }] })]),
        modelValue: {},
      },
    })
    await nextTick()
    expect(wrapper.find('[data-fb-field="b"] input').attributes('disabled')).toBeDefined()
  })

  it('provider 字段视图消费集中选项表（初载经执行器发起）', async () => {
    const provider = vi.fn(async () => [{ label: '甲', value: 1 }])
    const wrapper = mount(FormRenderer, {
      props: {
        schema: schema([field('city', { type: 'select', source: { kind: 'provider', providerId: 'p1' } })]),
        modelValue: {},
        services: { providers: { p1: provider } },
      },
    })
    await nextTick()
    await Promise.resolve()
    await nextTick()
    expect(wrapper.find('[data-fb-field="city"]').exists()).toBe(true)
    expect(provider).toHaveBeenCalledTimes(1) // 初载由执行器统一发起（视图不再自行加载）
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd packages/vue-arco && pnpm vitest run src/form-renderer/reactions.test.ts`
Expected: FAIL（视图传 source 拿不到集中表 / 显隐未合并——部分用例可能已因 Task 4 通过，以「失败数 > 0」为失败基线；若全绿说明接线已在 Task 4 生效，此步仅确认测试本身有效）

- [ ] **Step 3: 实现** — 三处机械替换 + `reactionsEnabled` 两处。

- [ ] **Step 4: 全绿回归**

Run: 仓库根 `pnpm test && pnpm typecheck && pnpm build`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add packages/vue-arco/src/views/fields/select-view.vue packages/vue-arco/src/views/fields/radio-view.vue packages/vue-arco/src/views/fields/checkbox-view.vue packages/vue-arco/src/views/fields/cascader-view.vue packages/vue-arco/src/designer/FormDesigner.vue examples/vue-arco/src/App.vue packages/vue-arco/src/form-renderer/reactions.test.ts
git commit -m "feature(vue-arco): 视图切换集中选项表并启用联动能力"
```
