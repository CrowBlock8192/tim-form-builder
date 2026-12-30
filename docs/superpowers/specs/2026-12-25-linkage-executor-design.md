# 联动执行器与配置检查设计

**日期:** 2026-12-25
**范围:** `packages/core`（配置检查增强）、`packages/vue`（执行器 + 渲染器接线）、`packages/vue-arco`（视图消费，预期接近零改动）
**状态:** 方案已确认（A：options 集中式 + 同步轮次循环）

## 意图

schema 已冻结联动协议（`packages/core/src/schema/types.ts:102-116`：`ReactionSpec` / `Condition` / `ReactionAction`），但没有任何执行代码；渲染器两处注释明确等待本任务接入（`packages/vue/src/renderer/context.ts:62`「provider 重新加载由联动任务接入」、`:97`「重试策略随联动任务定义」）。本任务交付执行运行时与配置检查，使 `reactions` 从「原样读写 + 能力警告」变为可执行能力。

依据与验收基准：协议设计 §4.5 执行规则（`docs/plan/02-public-protocol-api-design.md`）、审计场景表 L1-L7（`docs/analyze/form-builder-upload-linkage.md` §3.2）。旧版不存在可运行联动（审计 §2），本能力为全新实现，无旧版对齐负担。

## 目标

### 执行器行为（协议 §4.5 逐条落地）

1. **触发**：挂载初始化执行一轮；此后 `values`（deep watch，同一 tick 多次变更合并为一轮）与 `schema` 变化触发重算。覆盖所有写入路径：`setValue`（input/linkage/upload）、`setFieldValues`、`reset`、受控 `modelValue` 同步、默认值 init。
2. **显隐/禁用全量重算**：每轮从基础配置 + 当前激活联动重算有效态；条件为假时回落基础值——撤销语义天然成立，不做增量补丁。
3. **条件求值**：`eq` / `ne` / `in` / `empty` + `all` / `any` 递归；无 `when` 视为恒真。`empty` 语义与 `required` 一致：`undefined` / `null` / `''` / `[]` 为空，`false` / `0` 视为有值。条件引用不存在的字段按空值求值，运行时不报错（配置检查负责存在性）。
4. **setValue 动作**：仅常量（表达式独立设计，协议 Q6）；仅在实际变化时写入，reason `'linkage'`（`ValueChangeReason` 已预留）。
5. **reloadOptions 动作**：经 `services.providers[providerId]` 发起；请求序号 + `AbortController`，过期响应丢弃；失败保留上次有效选项并记录 error 状态；成功后执行**失效值清理**——目标字段当前值不在新选项树（含 `children` 递归）中的部分被清除，多选逐项过滤；过期请求不得触发清理。
6. **轮次收敛**：同步轮次循环迭代到不动点，上限 8 轮；超出上限 console.warn 并停止应用后续 `setValue`（显隐/禁用仍按最后一轮重算），防止扩展逻辑循环。
7. **运行时隐藏语义**：有效隐藏 = 基础 `hidden === true` 或运行时覆盖；隐藏字段不渲染（`NodeView`）、提交校验跳过（`validate()` 过滤 issues）、值保留——与静态 `hidden` 三条语义对齐。

### 配置检查（`packages/core/src/schema/validate.ts`）

8. `watch` 必须为非空字符串数组，且每个元素必须引用已存在的字段 id（拼错的 watch 会静默永不触发，与 target 同级 error）；`actions[].target` 必须引用已存在的字段 id；`reloadOptions.providerId` 必须为非空字符串；`when` 中引用的 `field` 必须出现在本条 `watch` 中（协议：「watch 必须列出条件读取的字段 ID」）。
9. **环检测**：以字段 id 建依赖图，写边为 `watch 字段 → setValue / reloadOptions 的 target`（`setVisible` / `setDisabled` 不写值，不入图）；DFS 检测环，发现环报 error（协议：「发现循环阻止保存」）。
10. **赋值冲突**：同一 target 被多个不同常量的 `setValue` 指向（跨联动、含嵌套 `all` / `any` 不影响本规则）报 error。
11. 检查**总是执行**，不依赖 `reactionsEnabled`；severity `error`。设计器保存拦截已存在（`Toolbar.vue:77` 统计 error 级 issue），无需新增保存代码。执行器随本任务内置后，设计器调用 `validateSchema` 时传 `{ reactionsEnabled: true }`（`FormDesigner.vue` 一处），消除执行器就绪后的能力误告警；独立消费验证脚本（`scripts/verify-consumption.mjs`）保持现状。

### 渲染器接线

12. context 新增运行时状态：集中式 options 表（`fieldId → { options, loading, error }`，仅 provider 源）与运行时显隐/禁用覆盖表；新字段按上传任务先例设为**必选**，`useFormDesigner` 画布桩同步补齐（外部 RendererContext 实现方同理）。
13. `useFieldOptions` 签名改为 `useFieldOptions(node: FieldNode)`（集中表按 fieldId 索引，`DataSourceSpec` 不携带 id 无法反查）：static 走现有直取路径，provider 改读 context 集中表；select / radio / checkbox / cascader 四视图机械替换为 `useFieldOptions(props.node)`（导出参数类型变更属首发前可接受的 break）。挂载初载收归执行器统一发起，**含隐藏字段**（用户确认挂载即载，见决定细节）。
14. `NodeView` 显隐判断合并运行时覆盖；`validate()` 在渲染器侧过滤运行时隐藏字段的 issues（不改 `validateValues` 签名）。
15. Schema 替换 / 卸载时 abort 全部在飞 provider 请求并重置执行器状态。

## 非目标

- 设计器 reactions 可视化编辑 UI（独立任务；现阶段经 Schema JSON 导入编辑）。
- 布局嵌套字段从不参与提交校验为**现有缺陷**（`validateValues` 只扫顶层节点，`packages/core/src/runtime/values.ts:143`），与本任务无关，另开任务修复（用户确认）；本任务的运行时隐藏过滤在渲染器侧完成，不动 `validateValues`。
- 动态参数映射：`params` 仅常量（协议 §4.5「依据联动样例补齐」，业务样例缺失）。
- `setValue` 计算表达式（协议 Q6 独立设计）。
- provider 失败的就地 UI 提示：本期 error 状态入 context + console.warn，视图渲染留待后续任务（审计 §3.2 失败提示列于「后续交付」）。
- `widgetActionConfig` 类事件动作、远程直传、跨表单联动。
- i18n：运行时文案硬编码中文（与上传任务一致，`services.t` 另有任务）。

## 反目标

- 不静默吞联动配置错误：未注册 providerId 保持校验警告语义；执行期 provider 失败必须有 error 状态记录。
- 不用隐式响应式连锁（每联动一个 `watchEffect`）实现传播：上限必须可控、可测。

## 约束

- 包分层：执行器放 `packages/vue/src/renderer/`（与 `useUploadField` 同模式），禁止 import `@tim-form/form-builder-vue-arco` 或任何 Arco 组件；协议类型不动（`ReactionSpec` 已冻结）。
- TS strict；包 lib ES2020——不得使用 `Array.prototype.at()`。
- 测试：vitest + happy-dom + @vue/test-utils；执行器测试参照 `useUploadField.test.ts` 的 Outer provide / Inner inject 宿主模式，deferred 工厂控制 provider 时序。
- 提交规范：`<type>(<scope>): <中文 subject ≤72 字，无句号>`；scope 按包用 `core` / `vue` / `vue-arco`。
- 配置检查需要全量字段 id 集，而 `validateReactions` 在遍历中被调用（节点 1 的 reactions 可引用节点 10）：遍历时收集 reactions 引用，遍历结束后统一做存在性 / 环 / 冲突检查。

## 方案取舍

**选型 1——provider 调用 / 选项状态所有权：**
- **A（选定）集中式**：options 状态与 provider 调用收归执行器（context 集中表），4 个选项视图零改动；异步编排（序号、取消、清理、失败保留）集中一处，vue 包单测直接驱动不挂 UI。
- **B（弃）分散式 reload 信号**：视图保留 options、watch 版本号自行重调。stale 丢弃 / 取消 / 失败处理要在 4 视图各写一份，失效值清理需视图回报执行器，链路绕，测试须挂视图。

**选型 2——触发与轮次模型：**
- **A（选定）同步轮次循环**：deep watch 触发 `runRounds()`，每轮全量求值 + 合并应用，迭代到不动点或上限。协议「同一轮合并更新」「运行时最大传播次数」直接落地，轮数可配可测。
- **B（弃）每联动 `watchEffect`**：依赖追踪自动化但联动写值引发的循环只能靠 Vue 内部递归上限兜底，报错不可控、轮数不可测，乱序清理难插入。

## 决定的细节（实现可按此执行，有异议提回）

- **轮次上限 8**，硬编码常量 + 可选参数覆盖；超出时 warn 文案含触发链路的首尾字段 id。
- **隐藏字段的 provider 选项挂载即载**（用户确认）：执行器不感知渲染状态，静态 `hidden` 与运行时隐藏字段一视同仁；懒加载（首次可见才载）留待后续优化，设计稿不预留接口。
- **未注册 providerId**：该字段 options 表记入 error 状态（如 `provider "x" 未注册`）+ console.warn，选项保持空——满足反目标「执行期失败必须有记录」，取代现状的静默空选项（`context.ts:88-89`）。连带效应：设计器预览（`Toolbar.vue:107`）不注入 services，provider 字段预览期为空选项 + 错误状态，L1 / L5 场景无法在设计器预览验证（已知限制，测试在 vue 包覆盖）。
- **迁移回归（预期）**：v1 直通 Schema 含环 / 未知 target / 赋值冲突时，`migrateSchema` 由「警告通过」变为 `ok:false` 拒绝——与协议「发现循环阻止保存」一致，属预期行为收紧。
- **同 target 多条激活的显隐/禁用合并**：保守优先——`setVisible(false)` 压过 `setVisible(true)`（hide wins），`setDisabled(true)` 压过 `setDisabled(false)`；同向多条不叠加。`setVisible(true)` 不覆盖基础 `hidden: true`（基础隐藏只能由设计器取消，联动只做临时显隐）。
- **清理写值形态**：单选清为删除该 key（`delete store[id]` + `emitUpdate`）；多选（`props.multiple === true`）逐项过滤保留合法项；清理走 `setValue(id, next, 'linkage')`，值为 `undefined` 时按删除处理。
- **初载也走序号守卫**：挂载初载与 reload 共用同一套请求编排，Schema 快速替换时旧响应不落表。
- **`reactions` 挂在 FieldNode 上，`watch` 可跨节点引用**（含布局内字段）；检查与执行均用全量字段表。
- **reloadOptions 的 target `source.kind` 为 `static` 时动作照常执行**（providerId 来自动作自身，与 target 的 source 声明无关）。
- **配置检查 issue 的 path** 指向 reactions 数组元素（如 `/nodes/3/reactions/0/actions/1/target`），环检测 path 指向环上第一条边所属的 reaction。

## 留给实现者

- 任务拆分建议顺序：core 配置检查 → 执行器核心（条件求值 + 轮次收敛 + 显隐/禁用重算）→ provider 编排（reload / 清理 / stale）→ 渲染器接线（context / NodeView / validate 过滤）→ 全仓回归。
- context 新增字段的精确命名、`useReactions.ts` 内部结构。
- 测试用例清单：L1-L7 场景各至少一条 + 轮次上限 / 撤销 / stale / 清理 / 冲突 / 环 / 隐藏跳过校验。
