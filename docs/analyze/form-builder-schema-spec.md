# FormBuilder Schema 规范（schemaVersion 1）

> 步骤 02 交付物。依据 `docs/plan/02-public-protocol-api-design.md` §4.1/§4.4/§4.5/§4.8，并吸收步骤 01 审计结论（`form-builder-capability-matrix.md` Q-01~Q-10、`form-builder-upload-linkage.md` Q1~Q6、`form-builder-dependency-audit.md` D1~D6）。状态：**待审阅**。

## 1. 审计问题的决议

| # | 问题 | 决议 | 理由 |
|---|---|---|---|
| Q-01 | 嵌套字段是否参与值收集 | **参与。** `FormValues` 对全部 `field` 节点按 `id` 平铺，与嵌套深度无关 | 旧版"仅顶层"是业务页面各自的序列化行为，不是协议语义 |
| Q-02 | 日期值格式 | `props.mode` ∈ `date \| week \| month \| quarter \| year`，`props.range: boolean` 单独表达；值格式由 `props.valueFormat` 决定，**缺省 `'timestamp'` → 值为毫秒时间戳 `number`**（后端返回时间戳，用户已确认）；需要字符串时设为 dayjs 格式串；range 值为 `[start, end]` | 旧版值为 `Date` 对象，JSON 往返后变 ISO 字符串，不可控；旧 `*-range` 模式在渲染器实际退化为 date range |
| Q-03 | select 多选表达 | 显式 `props.multiple: boolean`；迁移规则 `limit > 1 → multiple: true` | 旧 `limit` 语义混淆数量与多选 |
| Q-04 | `required` 与 `rules` 关系 | `required` 生成隐含必填规则，`rules` 追加在其后（**合并**，不再替换） | 旧版显式 rules 会静默取消必填 |
| Q-05 | `autoLabel` / `labelSpan` / `wrapperSpan` | `labelSpan`/`wrapperSpan` → `form.extensions.arco`；**`autoLabel` 取消**，迁移时静默丢弃，新协议不含该键 | 前两者是 Arco 栅格属性；后者渲染器从未读取，用户确认无消费方 |
| Q-06 | checkbox 顶层 `defaultValue` | 迁移时与 `config.defaultValue` 合并读取，`config` 优先，冲突记录警告 | 步骤 02 §4.9 已定 |
| Q-07 | 自定义校验注册 | `services.validators[validatorId]`，`validatorId` 须匹配 `^[A-Za-z][\w.-]*$` | 与 §4.4 `validatorId` 一致 |
| Q-08 | 取值失败语义 | `validate()` 返回 `ValidationResult`，`getValues()` 永远返回快照；**不再提供抛出式 `getValue()`** | 旧 `getValue()` 失败返回 `undefined` 本身就不抛出 |
| Q-09 | 列表 key | 节点 `id` | — |
| Q-10 | 设计器导入/导出 | 首发提供：JSON 面板可查看、编辑、导入（经 `validateSchema`）、复制导出 | 替代 Monaco 只读预览 |
| Q1 | 上传运行时项 | `UploadItem`（见 API 契约 §5）仅存在运行时，Schema 值为 `UploadedFile[]` | — |
| Q3 | 远程直传 | 首发不支持 `dataSourceType: 'remote'`，迁移给出警告 `legacy.uploadRemoteUnsupported` | 宿主在 `services.upload` 内自行决定直传或站内 |
| Q4 | `upload-status` 事件 | 废弃；改为 `uploading-change(boolean)` 事件 + `validate()` 期间上传中字段返回 `upload.inProgress` | 旧事件失败时不发出，导致业务提交锁死 |
| Q5 | 旧联动配置 | 非空 `actions` / `widgetActionConfig` / `dataSourcesConfig.remote|variable` → 警告 `legacy.linkageUnsupported`，原文保留在 `extensions.legacy` | 不能静默丢弃，也不能自动转换 |
| Q6 | `setValue` 表达式 | 首版仅常量 | 独立任务设计 |
| D2 | `icon` | 迁移时丢弃 | 注册表按 `type` 提供 |
| D3 | 旧数据源类型 | `static` → `source.kind: 'static'`；`json` → `JSON.parse` 成功则转 static，失败记错误；`remote`/`variable` → Q5 | `eval` 必须移除 |
| D6 | 全局 `Message` | 不使用；反馈走字段内提示与事件 | 宿主未全局安装 Arco |
| 新 | `id` 约束 | `^[A-Za-z0-9_-]{1,64}$`，文档内唯一 | 兼容旧 8 位 uid |

## 2. 节点结构（相对步骤 02 §4.1 的补充）

```ts
interface FormSchema {
  schemaVersion: 1
  form: { layout: 'vertical' | 'horizontal' | 'inline'; size?: 'small' | 'medium' | 'large'; labelAlign?: 'left' | 'right'; extensions?: JsonObject }
  nodes: FormNode[]
  dataSources?: Record<string, DataSourceSpec>
  extensions?: JsonObject
}

interface FieldNode extends NodeBase {
  kind: 'field'
  props?: JsonObject            // 通用属性，形状由 §3 类型表约束
  defaultValue?: JsonValue
  required?: boolean
  disabled?: boolean
  hidden?: boolean              // 静态隐藏：不渲染、不校验、保留值
  hideLabel?: boolean
  tooltip?: string
  rules?: ValidationRule[]
  source?: DataSourceSpec
  reactions?: ReactionSpec[]
  extensions?: JsonObject       // 命名空间：arco / element / legacy / business
}

interface LayoutNode extends NodeBase {
  kind: 'layout'
  props?: JsonObject
  regions: { id: string; label?: string; span?: number; nodes: FormNode[] }[]
}
```

- `extensions` 的顶层键为命名空间；`arco` 由 Arco 适配器解释，`legacy` 由迁移器写入，`business:*` 归业务。核心对 `extensions` 只做 JSON 校验与原样读写。
- `disabled` 与表单级 `disabled` 取逻辑或；`hidden` 与联动显隐取逻辑或（联动任务接入后）。
- 展示与布局节点不得出现在 `FormValues` 中。

## 3. 类型注册表（首发 18 类）

值类型为 `FormValues[id]` 的 JSON 形态。"迁移来源"列指出旧 `config` 键 → 新位置的映射，详细规则见迁移规范。

### 3.1 字段节点（`kind: 'field'`）

| type | 值类型 | `props`（★ 必填默认由注册表补齐） | `defaultValue` 语义 | 迁移来源 |
|---|---|---|---|---|
| `input` | `string` | `placeholder?` `maxLength?` `clearable?: boolean` | 字符串；`''` 视为有值 | `config.placeholder/maxLength/clearable`；`prefix/suffix` → `extensions.arco.prepend/append` |
| `textarea` | `string` | `placeholder?` `maxLength?` `minRows?=2` `maxRows?=5` `clearable?` | 同上 | 同名 |
| `input-number` | `number` | `min?` `max?` `step?=1` `precision?` `placeholder?` `suffix?`（Arco 有 suffix 时隐藏步进按钮） | 数值 | 同名 |
| `input-tag` | `string[]` | `placeholder?` `maxTagCount?` | 字符串数组 | `limit` → `maxTagCount` |
| `select` | `string \| number \| (string\|number)[]` | `placeholder?` `multiple?=false` `allowCreate?=false` `allowSearch?=false` | 单选标量 / 多选数组 | `limit>1` → `multiple`；`data.static` → `source` |
| `radio` | `string \| number` | `direction?: 'horizontal' \| 'vertical'` | 标量 | `data.static` → `source` |
| `checkbox` | `(string\|number)[]` | `direction?` | 数组 | 同上；旧 `type` 丢弃 |
| `switch` | `boolean \| JsonValue` | `checkedValue?=true` `uncheckedValue?=false` | `checkedValue` / `uncheckedValue` | 同名（旧版误绑为 direction，迁移保留原值） |
| `rate` | `number` | `count?=5` `allowHalf?=false` `size?: 'small'\|'medium'\|'large'` | 数值 | 同名 |
| `slider` | `number` | `min?=0` `max?=100` `step?=1` `showSteps?=true` `marks?: Record<string, string>` | 数值 | 同名；旧 `marks: {}` 丢弃 |
| `date-picker` | `number \| [number, number]`（毫秒时间戳；`valueFormat` 为格式串时为字符串） | `mode?=date` `range?=false` `showTime?=false` `valueFormat?='timestamp'` `format?`（展示格式） `placeholder?` | 见 §1 Q-02；接受 `number` / ISO 字符串 / 格式串作为输入 | `*-range` → `mode` + `range`；`''` 默认值丢弃 |
| `cascader` | `string \| number \| (string\|number)[]` | `placeholder?` `multiple?=false` `checkStrictly?=false` `pathMode?=false` | 标量 / 数组 | `limit>1` → `multiple`；`strict` → `checkStrictly` |
| `upload` | `UploadedFile[]` | `listType?: 'picture' \| 'text'` `multiple?=false` `limit?` `accept?: string[]` `name?='file'` `draggable?=false` `tip?` `maxSizeMb?` | 数组 | `widgetType` → `listType`；`limit>0` → `multiple`；`accept` 修正 `'docx'` 映射；其余宿主相关键见迁移规范 §4 |

### 3.2 展示节点（`kind: 'display'`，不产生值）

| type | `props` | 说明 |
|---|---|---|
| `button` | `variant?: 'primary' \| 'secondary' \| 'outline' \| 'dashed' \| 'text'` `status?: 'normal' \| 'success' \| 'warning' \| 'danger'` `shape?: 'square' \| 'round' \| 'circle'` `size?` | **首发仅展示，无动作**（用户已确认）；动作能力留待后续版本通过注册表扩展，协议中不预留字段 |
| `typography` | `variant?: 'primary' \| 'secondary' \| 'success' \| 'warning' \| 'danger'` `text?: string` | 文本取 `props.text`，缺省取 `label` |
| `divider` | `orientation?: 'left' \| 'center' \| 'right'` `lineType?: 'solid' \| 'dashed' \| 'dotted'` | 文本取 `label` |

旧版这三类在挂载时用 `Object.assign` 把默认值写回 Schema；新协议由注册表的默认节点工厂在**创建时**补齐，渲染器不得修改 Schema。

### 3.3 布局节点（`kind: 'layout'`）

| type | `props` | `regions` |
|---|---|---|
| `grid` | `gutter?=16` `align?: 'start' \| 'center' \| 'end' \| 'stretch'` `justify?: 'start' \| 'center' \| 'end' \| 'space-around' \| 'space-between'` | 每列一个区域，`span` 1–24；一行 `span` 之和 ≤ 24 不强制等于 24（和 ≠ 24 给警告 `layout.spanSum`） |
| `tab` | — | 每个标签页一个区域，`label` 为页名 |

区域 `id` 在文档内唯一；迁移时生成 `${nodeId}-r${index}`，保证重复迁移结果一致。**区域内的全部节点都渲染**（旧版只渲染 `widgets[0]`）。

## 4. 数据源

```ts
interface DataSourceSpec {
  kind: 'static' | 'provider'
  options?: { label: string; value: string | number | boolean; disabled?: boolean; children?: DataSourceSpec['options'] }[]
  providerId?: string
  params?: JsonObject
}
```

- `static.options` 支持任意深度 `children`（cascader）。
- `provider` 首发仅保留协议；执行由联动任务接入。设计器遇到 `provider` 节点提示"能力未启用"并阻止发布。
- 禁止在 `options`、`params`、`defaultValue`、`rules` 中出现函数、脚本字符串或凭证；结构校验发现 `__proto__`、`constructor`、`function`、`=>`、`token`、`Authorization` 等键名时报告 `schema.forbiddenContent`（错误）。

## 5. 校验规则语义

| 规则 | 适用值类型 | 判定 |
|---|---|---|
| `required` | 全部 | `undefined`/`null`/`''`/`[]` 失败；`false`、`0` 有值 |
| `type` | 按声明 | 与 `typeof` 及数组/对象判定；`email`/`url`/`ip` 用核心内置正则 |
| `min` / `max` | string → 长度；number → 范围；array → 元素数 | — |
| `validatorId` | 全部 | 从 `services.validators` 取；未注册 → `validator.missing`（错误，阻止提交） |
| `trigger` | — | `['change']` 缺省；提交时执行全部规则 |

`ValidationIssue.code` 取值：`rule.required` `rule.type` `rule.min` `rule.max` `rule.custom` `upload.inProgress` `validator.missing` `schema.forbiddenContent`。

## 6. 结构校验问题码（`SchemaIssue.code`）

| 码 | 级别 | 触发 |
|---|---|---|
| `schema.version.unsupported` | 错误 | `schemaVersion` 缺失或 ≠ 1 |
| `schema.node.duplicateId` | 错误 | `id` 重复 |
| `schema.node.invalidId` | 错误 | `id` 不匹配 §1 约束 |
| `schema.node.unknownType` | 错误（渲染/提交）/ 警告（设计器占位） | `type` 未注册 |
| `schema.layout.invalidSpan` | 错误 | `span` 不在 1–24 |
| `layout.spanSum` | 警告 | 一行 `span` 之和 ≠ 24 |
| `schema.rule.invalid` | 错误 | 规则字段类型不合法 |
| `schema.config.invalid` | 错误 | `props` 不符合类型表（如 `mode` 非法） |
| `schema.forbiddenContent` | 错误 | §4 禁止内容 |
| `schema.extension.unknownNamespace` | 警告 | `extensions` 命名空间未被任何已注册适配器声明 |
| `legacy.*` | 警告 | 迁移器写入，见迁移规范 §5 |
| `service.upload.missing` | 错误（运行时） | 存在 `upload` 节点但未注入 `services.upload` |
| `capability.reactionsDisabled` | 警告 | 存在 `reactions`/`provider` 但执行器未注册 |

错误级别：设计器**阻止保存**，渲染器**阻止提交**；警告级别：两处均提示但放行。

## 7. 业务确认结果（2026-12-23）

| # | 项 | 结论 |
|---|---|---|
| P1 | 日期值格式 | **后端返回时间戳** → `valueFormat` 缺省 `'timestamp'`，值为毫秒 `number`；渲染器接受 `number` / ISO 字符串 / 格式串作为输入。若后端实际为秒级时间戳，由宿主适配层在提交/回显时换算，协议层固定毫秒 |
| P2 | 存量 `accept` 错误映射 | **修正**：旧 `uploadFileTypes.file` 仅有 `.doc` / `.xls` / `.xlsx`（标签为 docx）三个固定选项且选择器不可自由输入，因此存量 `.xlsx` 只能来自"docx"选项 → 迁移替换为 `.docx` 并警告 `legacy.acceptMismatch`（"已将 .xlsx 修正为 .docx，请核对"）。新包选项表同时提供 `.docx` 与 `.xlsx` |
| P3 | `autoLabel` | **取消**：无消费方，迁移静默丢弃，不进入 `extensions.legacy` |
| P4 | `button` 动作 | **仅展示**，协议不预留动作字段 |
