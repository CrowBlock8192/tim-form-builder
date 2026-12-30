# 步骤 02 公共协议与 API 详细设计

> 状态为已收到审阅回复。依据 `E:\Npm Public\tim-form-builder\docs\plan\00-migration-outline.md`、`E:\Npm Public\tim-form-builder\docs\plan\01-requirements-source-audit-design.md` 和 `E:\Npm Public\tim-form-builder\docs\plan\form-builder-npm-requirements.md`。以下接口供后续实现与验证，复杂联动本版预留扩展位置。

## 1. 目标

为 `@tim-form/form-builder` 定义可版本化的表单协议、设计器和渲染器 API、校验、联动、上传及扩展契约。首发 Vue 3 + Arco Design，后续适配 Element Plus 和 React + Ant Design。Vue 和 React 使用同一份通用 Schema，各自提供原生视图。

## 2. 范围与前置条件

- 本步骤确定协议与行为，步骤 03 负责包结构和代码分层，步骤 04 负责构建与类型产物，步骤 05 负责适配实现。
- 上传作为独立实施任务。复杂联动本版预留协议和扩展位置，功能由独立任务实现。是否随首发交付由独立任务的发布范围决定。
- 已有平铺旧 Schema 样例。嵌套、真实上传响应和业务联动样例尚待补齐，迁移覆盖范围须以样例验证。
- 首发 ESM + TypeScript 类型声明，支持现代浏览器近两年版本，暂不承诺 SSR。旧格式兼容一个主版本周期。

## 3. 现状分析

现有 Schema 使用 `widgetsConfig` 保存控件，`uid` 同时充当字段值键，`grid.cols[].widgets` 和 `tab.panes[].widgets` 表示嵌套。字段配置在 `config` 中，规则可能是 JSON 字符串或数组。设计器和渲染器直接修改传入对象。

现有 `FormRender.vue` 在挂载时对空位填充默认值。`validate()` 透传 Arco 结果，失败可能以错误对象解析，`getValue()` 在失败时抛出。上传绑定宿主请求和登录态，联动配置存在预留结构，远程数据源执行链尚不完整。

新协议需要区分设计配置、填写值和临时运行状态，并保留旧字段 ID。已有样例的 `defaultValue` 有出现在控件顶层的情况，例如 checkbox，迁移时须与 `config.defaultValue` 一并检查。

## 4. 方案设计

### 4.1 Schema 结构

采用 JSON 可序列化的文档结构。`schemaVersion` 表示协议版本，与 npm 包版本独立。首版拟使用整数 `1`，根节点包含表单配置和有序节点。节点 ID 在整份文档内唯一，默认作为填写值的键。布局节点不产生填写值。

```ts
type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }
type JsonObject = { [key: string]: JsonValue }

interface FormSchema {
  schemaVersion: 1
  form: {
    layout: 'vertical' | 'horizontal' | 'inline'
    size?: 'small' | 'medium' | 'large'
    labelAlign?: 'left' | 'right'
  }
  nodes: FormNode[]
  dataSources?: Record<string, DataSourceSpec>
  extensions?: JsonObject
}

interface NodeBase {
  id: string
  type: string
  label?: string
  extensions?: JsonObject
}

interface FieldNode extends NodeBase {
  kind: 'field'
  props?: JsonObject
  defaultValue?: JsonValue
  required?: boolean
  disabled?: boolean
  hidden?: boolean
  hideLabel?: boolean
  rules?: ValidationRule[]
  source?: DataSourceSpec
  reactions?: ReactionSpec[]
}

interface LayoutNode extends NodeBase {
  kind: 'layout'
  props?: JsonObject
  regions: { id: string; label?: string; span?: number; nodes: FormNode[] }[]
}

interface DisplayNode extends NodeBase {
  kind: 'display'
  props?: JsonObject
}

type FormNode = FieldNode | LayoutNode | DisplayNode
type FormValues = Record<string, JsonValue>
```

`type` 使用稳定名称，如 `input`、`select`、`grid`、`tab`。`props` 保存字段通用属性，例如 placeholder、options、multiple。各类型的属性形状由注册表中的类型定义约束。UI 专有配置放入 `extensions` 的适配器命名空间，例如 `arco`。未知节点类型在设计器显示占位并保留原始配置，渲染器报告不支持的节点，提交校验不得静默放行。

布局的 `regions` 按数组顺序渲染。栅格区域 `span` 使用 24 列约定，标签区域使用 `label`。区域 ID 用于稳定选择和拖放。按钮按展示节点注册，动作通过受控动作注册表解析。默认值、选项、规则和扩展配置均不得包含函数或凭证。

```json
{
  "schemaVersion": 1,
  "form": { "layout": "vertical", "size": "medium" },
  "nodes": [
    { "kind": "field", "id": "name", "type": "input", "label": "姓名", "required": true },
    { "kind": "field", "id": "city", "type": "select", "label": "城市",
      "props": { "options": [{ "label": "北京", "value": "beijing" }] } }
  ]
}
```

### 4.2 设计器 API 与更新

Vue 设计器接收 `schema: FormSchema`，发出 `update:schema`，参数为完整的新 Schema。支持 Vue 的 `v-model:schema`。拖放、复制、删除、属性修改通过统一更新入口生成新文档，保留未修改节点的 ID。复制节点及所有后代时重新生成 ID。禁止修改调用方传入的对象。

```vue
<FormDesigner v-model:schema="schema" :registry="registry" />
```

拟暴露 `getSchema(): FormSchema` 及 `validateSchema(): SchemaIssue[]`。返回 Schema 为快照，调用方修改快照不会改变设计器状态。设计器选择、面板展开等临时状态不写入 Schema。父组件传入新 Schema 时同步画布；选中节点不存在时清除选择。事件按一次用户操作提交一次完整变更。

React 后续使用 `schema` 和 `onSchemaChange(next)` 表达相同语义。撤销重做可基于变更快照实现，历史记录归属和容量由视图层单独定义。

### 4.3 渲染器与填写值

Vue 渲染器接收 `schema`、`modelValue`、`defaultValues`、`disabled` 和 `services`。提供 `modelValue` 时为受控模式，通过 `update:modelValue` 发出新值。未提供时内部维护值，使用 `defaultValues` 初始化。两种模式均发出 `change`，携带完整值及变更字段 ID。模式在挂载时确定，运行中切换需重新挂载。

```ts
interface ValueChange {
  values: FormValues
  fieldId?: string
  reason: 'input' | 'linkage' | 'reset'
}

interface ValidationIssue {
  fieldId: string
  code: string
  message: string
}

interface ValidationResult {
  valid: boolean
  issues: ValidationIssue[]
}

interface RendererHandle {
  getSchema(): FormSchema
  getValues(): FormValues
  validate(): Promise<ValidationResult>
  reset(): void
}
```

`update:modelValue` 的参数为完整 `FormValues`，`change` 的参数为 `ValueChange`。重置整表时省略 `fieldId`。受控模式以父组件传入的值为准，事件只提供候选值。父组件未接纳更新时，后续渲染仍使用原值。`getValues()` 返回当前已生效的值。自定义校验异常通过拒绝 Promise 向调用方报告，正常校验不通过返回问题列表。

初始化优先使用受控值或 `defaultValues`，仅对缺失或 `undefined` 的字段应用节点默认值。显式 `null`、空字符串、`false`、`0` 和空数组均视为已有值。对象与数组深拷贝，禁止共享默认对象。受控初始化补值通过更新事件通知父组件，避免原地写入。需在实现中防止重复初始化事件。

`getValues()` 返回当前值快照，`validate()` 对正常校验失败返回 `{ valid: false, issues }`，异常服务错误单独报告。`reset()` 恢复初始化快照并发出更新事件。旧 `getValue()` 的提交前校验语义由调用方先调用 `validate()` 再取值实现，若需兼容旧调用可提供明确标注的迁移封装。

静态隐藏和联动隐藏字段不渲染且不参与校验，默认保留已有值。禁用由表单级、字段级和联动状态取逻辑或，禁用字段默认保留值并参与校验。删除字段时移除其值；运行时 Schema 替换只保留仍存在的 ID。隐藏清值必须通过联动显式配置。展示和布局节点不写入值对象。

### 4.4 校验

```ts
interface ValidationRule {
  type?: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'email' | 'url' | 'ip'
  required?: boolean
  min?: number
  max?: number
  message?: string
  trigger?: ('change' | 'blur')[]
  validatorId?: string
}
```

通用规则由核心定义语义，适配层负责展示错误和触发时机。字符串长度、数值范围和数组长度分别依据值类型处理。`required` 对缺失、null、空字符串和空数组判为失败，`false` 和 `0` 视为有值。无 trigger 时默认 change，提交时执行所有规则。自定义校验通过 `validatorId` 从宿主注册表获取，可返回异步结果。规则配置无效或校验器未注册时返回配置错误并阻止提交。

### 4.5 数据源与复杂联动

```ts
interface DataSourceSpec {
  kind: 'static' | 'provider'
  options?: { label: string; value: string | number | boolean; children?: DataSourceSpec['options'] }[]
  providerId?: string
  params?: JsonObject
}

interface ReactionSpec {
  watch: string[]
  when?: Condition
  actions: ReactionAction[]
}

type Condition =
  | { field: string; op: 'eq' | 'ne' | 'in' | 'empty'; value?: JsonValue }
  | { all: Condition[] }
  | { any: Condition[] }

type ReactionAction =
  | { target: string; kind: 'setVisible' | 'setDisabled'; value: boolean }
  | { target: string; kind: 'setValue'; value: JsonValue }
  | { target: string; kind: 'reloadOptions'; providerId: string }
```

静态选项支持树形 children。动态选项以 `providerId` 引用宿主注册的异步提供器，参数引用字段值的表达形式在实现前依据联动样例补齐。禁止执行 Schema 中的任意脚本。复杂联动首发需要覆盖显隐、禁用、赋值、选项刷新和依赖字段变化后清理失效选项。

联动按依赖顺序计算，同一轮合并更新，避免中间状态反复触发。条件为假时本条动作不生效，重新计算状态以撤销上轮临时显隐和禁用效果。设计时检测不存在的目标及循环依赖，发现循环阻止保存。异步提供器通过取消信号和请求序号处理过期响应；失败保留上次有效选项并报告错误。赋值动作仅在值实际变化时传播，运行时设置最大传播次数防止扩展逻辑循环。

每条联动的 `watch` 必须列出条件读取的字段 ID。初始化时执行一次，之后仅在依赖值变化时执行。同一目标收到多个互斥赋值时报告配置冲突并阻止保存。显隐和禁用以基础配置为起点重新计算。提供器接收当前值快照，可通过 `params` 传递常量。需要动态参数映射或计算表达式的场景须依据业务样例补充协议。

例如地区变化时清空城市，再通过注册的提供器刷新城市选项。城市选项和加载状态属于运行时状态，城市的字段值仍保存在 `FormValues` 中。失效值清理须在选项成功返回后执行，过期请求不得修改当前值。

### 4.5.1 复杂联动场景与本版边界

本版保留 `reactions`、`source` 和服务注册位置，支持配置检查与原样读写。上文联动执行规则作为独立任务的设计输入。未启用执行器时，遇到联动配置应提示能力未启用，提交前阻止静默忽略。后续执行器通过注册接口接入。

| 场景 | 触发与预期行为 | 需验证的边界 |
|---|---|---|
| 地区选择城市 | 地区变化后清空城市，按地区刷新城市选项 | 快速切换地区时丢弃旧响应 |
| 发票类型控制抬头 | 选择企业后显示并要求填写税号 | 隐藏时保留值，提交时跳过隐藏字段校验 |
| 申请类型控制编辑 | 审批类型变化后禁用指定字段 | 表单级禁用仍生效，条件撤销后恢复字段状态 |
| 数量与单价计算金额 | 数量或单价变化后更新金额 | 精度、空值和手动编辑优先级需业务定义，计算表达式待独立设计 |
| 多级选项联动 | 部门变化后依次清理人员和岗位，加载新选项 | 请求失败时提示，避免旧选项被误用 |
| 多条件显隐 | 同时满足申请类型和金额条件时显示附件 | 初始化与多条件同时变更结果一致 |
| 循环依赖 | A 修改 B，B 又修改 A | 配置检查报告循环并阻止启用 |

独立任务还需明确动态参数映射、动作冲突、清值策略及异步取消。上述场景作为需求和验收输入，实际执行能力由独立任务交付。

### 4.6 上传和宿主服务

```ts
interface UploadedFile {
  name: string
  url: string
  id?: string
}

interface UploadContext {
  fieldId: string
  signal: AbortSignal
  onProgress: (percent: number) => void
}

interface FormServices {
  upload?: (file: File, context: UploadContext) => Promise<UploadedFile>
  removeFile?: (file: UploadedFile, context: { fieldId: string; signal: AbortSignal }) => Promise<void>
  providers?: Record<string, (params: JsonObject, values: FormValues, signal: AbortSignal) => Promise<JsonValue>>
  validators?: Record<string, (value: JsonValue | undefined, values: FormValues) => Promise<string | undefined> | string | undefined>
}
```

上传文件存储为 `UploadedFile[]` 的 JSON 数据，上传进度、错误、取消控制器和原始 File 对象只存在运行时。上传中禁止提交；失败支持重试或移除。删除远端失败时保留原值并提示。卸载或取消时中止请求。宿主负责认证、地址、请求格式和返回值映射。缺少服务时明确提示配置错误。Schema 不保存 token、请求头中的秘密或固定业务地址。

### 4.7 注册与适配

字段注册项包含类型名、节点配置校验、默认配置工厂、值转换、设计属性面板与渲染实现。核心只定义框架无关的元数据和校验契约。Vue/React 分别注册各自的视图实现。UI 适配器处理组件属性、事件、值格式和错误展示。冲突类型默认拒绝重复注册，覆盖必须显式声明。

自定义字段使用命名空间类型，如 `business:department`，并声明数据序列化规则。缺少适配实现时保留配置并报告能力缺失。适配器专有配置需在跨端渲染时给出可识别的降级提示。

注册表分为协议元数据和框架视图注册两部分。协议元数据提供类型名、默认节点工厂和配置检查函数。视图注册提供字段渲染组件与属性编辑组件。注册函数由应用初始化时调用，函数本身不写入 Schema。后续步骤确定注册表所在包和导出方式。

### 4.8 诊断与迁移结果

```ts
interface SchemaIssue {
  path: string
  code: string
  message: string
}

type MigrationResult =
  | { ok: true; schema: FormSchema; warnings: SchemaIssue[] }
  | { ok: false; errors: SchemaIssue[]; warnings: SchemaIssue[] }
```

路径采用 JSON Pointer 表达，如 `/nodes/0/id`。结构校验汇总可定位的问题。遇到未知字段类型可保留并报告，发布和渲染提交前必须处理。节点 ID 冲突、非法版本和无法解析的规则属于迁移错误。

### 4.9 旧 Schema 迁移

提供纯函数 `migrateSchema(input: unknown): MigrationResult`，结果包含新文档、警告和错误。先识别无版本的旧结构，逐层转换 `widgetsConfig`、栅格和标签页，保留合法且唯一的 uid。将 `config.label`、`required`、`disabled`、`hideComponent`、规则、默认值与选项映射到新字段。`hideComponent` 映射到 `hidden`。顶层与 config 同时存在默认值时优先 config 并记录冲突警告。

规则字符串只按 JSON 解析，非法内容记录错误位置。旧规则类型需逐项映射，无法等价转换时保留原配置供人工处理。`dataSourcesConfig` 和 `widgetActionConfig` 中无法识别的内容放入带命名空间的迁移扩展并报告，禁止自动执行。`icon` 等编辑器信息可由注册表恢复。重复或非法 ID 应阻止自动迁移并提供路径，避免覆盖存量值。

迁移不修改输入，失败时不返回可直接发布的文档。保存原始数据备份后由业务方显式保存迁移结果。首个稳定主版本内支持旧格式读取，下一主版本移除前在变更日志提供迁移说明。未知更高协议版本报错并保留原文。

迁移示例中，旧节点的 `uid` 为 `lwRYzveo` 时，新节点的 `id` 保持 `lwRYzveo`，旧表单值可继续按该键读取。`config.data.static` 转换为静态选项。旧值中不属于已识别字段的键交给业务方决定是否保留，迁移工具提供诊断信息。

## 5. 文件变更清单

步骤 02 实施时计划新增以下文件，实际包目录由步骤 03 确定。

| 路径 | 内容 |
|---|---|
| `E:\Npm Public\tim-form-builder\docs\analyze\form-builder-schema-spec.md` | Schema 与字段属性规范 |
| `E:\Npm Public\tim-form-builder\docs\analyze\form-builder-api-contract.md` | 组件、服务、注册和错误契约 |
| `E:\Npm Public\tim-form-builder\docs\analyze\form-builder-migration-spec.md` | 旧字段映射、迁移与冲突处理 |
| `E:\Npm Public\tim-form-builder\docs\analyze\fixtures` | 脱敏旧样例和预期迁移结果 |

源码类型、迁移器和核心实现文件由后续分层方案确定。本次交付为详细设计文档。

## 6. 接口与类型变更

公共协议使用 `FormSchema`、`FormValues`、`ValidationResult` 和服务注册契约。Vue 新增 `update:schema`、`update:modelValue` 和 `change` 事件。渲染器提供值快照、校验与重置方法。现有 `formModel` 原地修改和 Arco 校验返回值通过迁移指南说明差异。现有业务提交格式 `serializeFormValue` 由业务适配层按需转换。

## 7. 迁移步骤

1. 固化字段类型、默认值、规则和布局协议，审阅示例及旧格式映射。
2. 定义纯 Schema 校验和迁移函数，先使用已收到的平铺样例核对结果。
3. 定义 Vue 受控事件和值模式，核对现有调用方的校验和取值行为。
4. 明确上传服务、数据源和联动场景，再安排独立实施任务。
5. 补充嵌套、联动和上传样例，验证后冻结首发协议。

## 8. 测试计划

- 协议测试覆盖合法和非法节点、重复 ID、未知类型、版本拒绝与 JSON 往返。
- 迁移测试覆盖平铺样例、嵌套布局、默认值冲突、规则字符串、未知配置和重复 ID。
- 值测试覆盖受控与非受控、默认值优先级、显式空值、重置及无输入对象修改。
- 校验测试覆盖必填、范围、异步校验、隐藏与禁用、配置错误。
- 联动测试覆盖依赖排序、循环、条件撤销、异步竞态和失败恢复。
- 上传测试覆盖进度、取消、失败重试、删除失败、多文件和提交拦截。
- Vue 与 React 使用相同 Schema 和预期值进行后续一致性验证。

## 9. 验收标准

- Schema 可序列化、可校验，字段与布局语义明确，跨框架无需改写通用配置。
- 每个公共方法和事件有确定的输入、输出、错误与生命周期约定。
- 旧样例迁移保留 ID 和数据语义，无法安全转换时提供可定位的错误。
- 上传与联动有明确服务接口、状态与异常处理，首发覆盖场景可追踪。
- 本步骤的未决项有处理结论或明确的后续验证责任。

## 10. 风险与回滚

现有线上 Schema 样例不完整，尤其是嵌套和联动，迁移兼容性须在上线前验证。数据迁移先备份原文，迁移失败保留旧数据并报告。新协议写入后旧业务版本可能无法读取，业务回退须保留原始 Schema 或提供经验证的逆向转换。受控模式可能影响已有直接修改对象的调用方，需提供迁移示例。异步联动和上传可能造成竞态，使用取消、序号和状态检查。

## 11. 审阅回复

1. 已接受隐藏字段保留值、禁用字段参与校验的默认语义。
2. 已接受渲染器默认内部维护值，同时支持 `modelValue` 受控模式。
3. 复杂联动由独立功能任务实现，本版预留位置。场景已补充至第 4.5.1 节。
4. 已接受从首个稳定版本开始计算旧格式一个主版本周期的兼容期。

## 12. 步骤 01 审计后的修正与交付

以下修正来自 `docs/analyze/` 的源码审计，正文保留原样以便对照：

| 位置 | 原文 | 修正 |
|---|---|---|
| §3 第 2 段 | "挂载时对空位填充默认值" | Arco 控件默认值不写入 `formModel`，未触碰字段为 `undefined` |
| §3 第 2 段 | "`getValue()` 在失败时抛出" | 失败时返回 `undefined`，不抛出 |
| §4.3 | "`getValue()` 的提交前校验语义由调用方先调用 `validate()` 再取值实现" | 维持；新 API 不提供抛出式取值 |
| §4.5 | "联动配置存在预留结构，远程数据源执行链尚不完整" | 旧版不存在任何可运行的联动；`remote` 实际把 Ref 赋给了 options |
| §4.9 | "`icon` 等编辑器信息可由注册表恢复" | 维持，迁移时丢弃 `icon` 与 `category` |
| §5 | "`utils/serialize.js`" | 该文件不存在；序列化散落在业务页面且仅取顶层字段 |

§5 交付清单已产出：`docs/analyze/form-builder-schema-spec.md`、`form-builder-api-contract.md`、`form-builder-migration-spec.md`、`fixtures/migrated/`。步骤 01 提出的 22 个协议问题已在 Schema 规范 §1 逐项决议，需要业务确认的 4 项（P1–P4）均有默认值，不阻塞步骤 03。
