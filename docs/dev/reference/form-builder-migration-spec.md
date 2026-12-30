# FormBuilder 旧 Schema 迁移规范

> 步骤 02 交付物。依据 `docs/plan/02-public-protocol-api-design.md` §4.8/§4.9，映射来源为 `form-builder-capability-matrix.md` §1/§3/§4。状态：**已实现**（`packages/core/src/migration/`，2026-12-23），实现中修正的条目见 §8。预期结果见 `docs/analyze/fixtures/migrated/`。

## 1. 入口与流程

```ts
migrateSchema(input: unknown, options?: MigrateOptions): MigrationResult
// { ok: true, schema, warnings } | { ok: false, errors, warnings }
// MigrateOptions { registry?: Record<string, WidgetTypeMeta>; declaredNamespaces?: string[] }
```

1. **识别**：`input.schemaVersion === 1` → 原样返回 `ok: true`（幂等，仍跑结构校验）；`schemaVersion` 为其他数字 → 错误 `schema.version.unsupported`；无 `schemaVersion` 且有 `widgetsConfig` 数组 → 旧格式；其他 → 错误 `legacy.unrecognized`。
   `options.registry` 为宿主扩展的节点类型（内置 18 类之外），两条路径的结构校验都使用它；`declaredNamespaces` 缺省 `['arco']`，`legacy` 与 `business:*` 始终允许。
2. **结构校验**：先跑新协议的结构校验（`id` 唯一/合法、`span` 范围、规则可解析）；任一错误 → `ok: false`，不返回文档。
3. **转换**：按 §2–§4 生成新文档；输入对象不被修改。
4. **警告汇总**：所有"无法等价转换但已保留"的内容给 `legacy.*` 警告。
5. **兼容期**：从首个稳定版起一个主版本内保留；下一主版本移除前在变更日志给出迁移指引。

## 2. 顶层映射

| 旧 | 新 | 规则 |
|---|---|---|
| `widgetsConfig[]` | `nodes[]` | 递归转换；空数组 → `[]` |
| `formConfig.layout` | `form.layout` | 值域相同 |
| `formConfig.size` | `form.size` | — |
| `formConfig.labelAlign` | `form.labelAlign` | — |
| `formConfig.labelSpan` / `wrapperSpan` | `form.extensions.arco.labelSpan` / `wrapperSpan` | 仅有值时写入 |
| `formConfig.autoLabel` | 丢弃 | 静默；该键无任何消费方（用户已确认取消） |
| `dataSourcesConfig.remote[]` 非空 | `extensions.legacy.dataSourcesConfig` | 警告 `legacy.linkageUnsupported` |
| `dataSourcesConfig.variable{}` 非空 | 同上 | 同上 |
| `widgetActionConfig[]` 非空 | `extensions.legacy.widgetActionConfig` | 同上 |
| `dataSourcesConfig` 全空 | 丢弃 | 静默 |
| （无） | `schemaVersion: 1` | — |

## 3. 节点通用字段

| 旧 | 新 | 规则 |
|---|---|---|
| `uid` | `id` | 原样保留；重复 → 错误 `schema.node.duplicateId`（附全部冲突路径）；不匹配 `^[A-Za-z0-9_-]{1,64}$` → 错误 `schema.node.invalidId` |
| `type` | `type` | 缺少 `type` → 错误 `schema.node.invalid`；未注册类型 → 保留节点（`kind` 取宿主注册表，缺省 `field`），警告 `schema.node.unknownType`，其 `config` 全部进 `extensions.legacy.config` 且不另发 `legacy.unknownConfig` |
| `category` | 丢弃 | 注册表提供 |
| `icon` | 丢弃 | 注册表提供 |
| `config.label` | `label` | — |
| `config.tooltip` | `tooltip` | — |
| `config.hideLabel === true` | `hideLabel: true` | 否则省略 |
| `config.required === true` | `required: true` | 与 `rules` 中的 `required` 合并，任一为真即必填（旧版有 `rules` 时忽略该开关，新版二者并存） |
| `config.disabled === true` | `disabled: true` | — |
| `config.hideComponent === true` | `hidden: true` | — |
| `config.trigger` | 每条规则的 `trigger` | 旧值为数组（`input`/`change`/`focus`/`blur`）；仅保留 `change`/`blur` 并去重，`input`/`focus` 无通用表达丢弃；等于缺省 `['change']` 或无有效值时省略。节点级 `trigger` 含 `blur` 且无带 `required` 的规则时，补一条 `{ required: true, trigger }` 使隐含必填校验仍在 blur 触发 |
| `config.rules`（字符串） | `rules[]` | `JSON.parse` 失败 → 错误 `legacy.ruleUnparsable`；解析为数组 → 逐条映射见 §3.1；解析为空对象 `{}`（上传默认配置）→ 静默丢弃；解析为其他非数组 → 警告 `legacy.ruleShapeUnsupported` 并保留到 `extensions.legacy.rules` |
| `config.hideLabel`（展示节点） | 丢弃 | 展示节点不包裹 `form-item`，该键无意义（旧版由挂载副作用写入） |
| `props` 值等于注册表默认 | 省略 | 迁移输出最小化，重复迁移结果稳定 |
| `config.defaultValue` | `defaultValue` | 节点顶层 `defaultValue`（如 checkbox）与 `config.defaultValue` 同时存在 → `config` 优先，警告 `legacy.defaultValueConflict` |
| `config.actions{}` 非空 | `extensions.legacy.actions` | 警告 `legacy.linkageUnsupported` |
| `config.dataSourceType: 'static'` + `config.data.static` | `source: { kind: 'static', options }` | 选项保留 `label`/`value`/`children`；其他键放入选项的 `extensions.legacy` |
| `config.dataSourceType: 'json'` + `config.data.static`（字符串） | `JSON.parse` 成功 → `source`；失败 → 错误 `legacy.jsonUnparsable` | **不再 `eval`** |
| `config.dataSourceType: 'remote'` | `extensions.legacy.dataSource` | 警告 `legacy.linkageUnsupported`；节点保留，`source` 缺省为空静态 |
| `config.dataSourceType` 缺省但有 `data.static` | `source` | 同 static |
| `config.remoteSearchMethod` | 丢弃 | 无运行时语义 |
| 其他未列出的 `config` 键 | `extensions.legacy.config` | 警告 `legacy.unknownConfig`（按节点汇总一条） |

### 3.1 规则映射

| 旧规则字段 | 新 | 说明 |
|---|---|---|
| `required: true` | 节点 `required: true` | 纯 `{ required: true }` 规则移除；带 `message` / `trigger` / 其他约束的规则原样保留，避免丢失自定义提示 |
| `message` | `message` | 原样；含 `${label}` 占位 → 替换为节点 `label` 文本 |
| `trigger` | `trigger: [value]` | 字符串转数组，处理同 `config.trigger` |
| `min` / `max` / `length` / `pattern` | `min` / `max` / `max`（length）/ `extensions.legacy.rule.pattern` | `pattern` 首版无通用表达，保留并警告 `legacy.rulePatternKept`；仅含 `pattern` 的规则不生成空规则 |
| `validator`（函数） | 错误 `schema.forbiddenContent` | 函数不可序列化，也不允许 |
| `type` | `type` | Arco 类型名 `string/number/boolean/array/object/email/url/ip` 直接对应 |

## 4. 按类型的 `config` → `props`

| type | 映射 | 特殊处理 |
|---|---|---|
| `input` | `placeholder` `maxLength` `clearable` 同名；`prefix`/`suffix` → `extensions.arco.prepend`/`append` | — |
| `textarea` | `placeholder` `maxLength` `clearable`；`minRows`/`maxRows` 为 `0`/`undefined` 时按默认 2/5 省略 | — |
| `input-number` | `min` `max` `step` `precision` `placeholder` `suffix` | 面板曾强制 `min >= 0`；存量 `min` 原样保留 |
| `input-tag` | `placeholder`；`limit` → `maxTagCount` | `defaultValue` 非数组 → 警告并转数组 |
| `select` | `placeholder` `allowCreate` `allowSearch`；`limit > 1` → `multiple: true`；`source` 见 §3 | `limit` 本身丢弃 |
| `radio` | `direction`；`source` | — |
| `checkbox` | `direction`；`source`；顶层 `defaultValue` 归位 | `type` 丢弃 |
| `switch` | `checkedValue` → `props.checkedValue`（旧值可能是非法 direction 字符串，若非 JSON 标量则丢弃并警告 `legacy.switchValueDropped`）；`defaultChecked: true` → `defaultValue = checkedValue ?? true` | — |
| `rate` | `count` `allowHalf` `size` | — |
| `slider` | `min` `max` `step` `showSteps`；`marks` 为空对象 → 省略 | `range` 存在 → 警告 `legacy.sliderRangeUnsupported` |
| `date-picker` | `mode` 以 `-range` 结尾 → 去后缀 + `range: true`；`showTime` `format` `placeholder`；`valueFormat` 缺省即注册表默认 `'timestamp'`，按最小化规则省略 | `defaultValue === ''` → 省略；`defaultValue` 为字符串日期时解析为毫秒时间戳（解析失败 → 警告 `legacy.defaultValueUnparsed` 并省略）；range 模式 `defaultValue` 非数组 → 转数组 |
| `cascader` | `placeholder`；`limit > 1` → `multiple`；`strict` → `checkStrictly`；`source`（树形） | — |
| `upload` | `widgetType` → `listType`（非 `picture` 一律 `text`，等于默认 `picture` 时省略）；`limit > 0` → `multiple: true`，`limit` 保留；`accept` 中的 `.xlsx` **替换为 `.docx`**（旧选项表只有 `.doc`/`.xls`/`.xlsx` 且不可自由输入，`.xlsx` 必来自"docx"标签）并警告 `legacy.acceptMismatch`；`name` `draggable` `tip` 同名 | `dataSourceType: 'remote'` → 警告 `legacy.uploadRemoteUnsupported`；`actionPrefix` `action` `requestMethod` `customHeaders` `customData` `headers` `data` `hasToken` `withCookie` `autoDelete` → `extensions.legacy.upload`，警告 `legacy.uploadHostConfigKept`（这些由 `services` 接管）；`rules` 走 §3 通用规则（旧默认值 `'{}'` 静默丢弃） |
| `button` | `type` → `variant`，`status` `shape` `size`；`hideLabel` 丢弃 | 挂载注入的键若缺失，按注册表默认工厂补齐，不算警告 |
| `typography` | `type` → `variant`；`'null'` → 省略 | 同上 |
| `divider` | `orientation` `type` → `lineType`；`label` → 节点 `label` | 同上 |
| `grid` | `cols[]` → `regions[]`，`span` 原样（缺省补 24，即 Arco `Col` 默认），`widgets[]` 递归；`config.gutter` `align` `justify` → `props`（等于默认 `16` / `stretch` / `start` 时省略） | 区域 `id = ${nodeId}-r${index}`；`span` 非法 → 错误；和 ≠ 24 → 警告 |
| `tab` | `panes[]` → `regions[]`，`name` → `label`，`widgets[]` 递归；`config` 非空 → `extensions.legacy.config` | 同上 |

## 5. 迁移问题码（`legacy.*`，标注**错误**的除外均为警告）

| 码 | 含义 |
|---|---|
| `legacy.unrecognized` | **错误**。既非新协议也非旧格式 |
| `legacy.ruleUnparsable` | **错误**。`rules` 字符串非法 JSON |
| `legacy.jsonUnparsable` | **错误**。`dataSourceType: 'json'` 内容非法 |
| `legacy.defaultValueConflict` | 顶层与 `config` 默认值同时存在且不一致，采用 `config` |
| `legacy.defaultValueCoerced` | `checkbox` / `input-tag` 默认值非数组，已转为数组 |
| `legacy.linkageUnsupported` | `actions` / `remote` / `variable` / `widgetActionConfig` 非空 |
| `legacy.unknownConfig` | 未识别的 `config` 键 |
| `legacy.rulePatternKept` | 正则规则无法通用表达 |
| `legacy.ruleShapeUnsupported` | `rules` 解析结果既非数组也非空对象 |
| `legacy.switchValueDropped` | `checkedValue` 非标量被丢弃 |
| `legacy.sliderRangeUnsupported` | 滑块 range 模式 |
| `legacy.acceptMismatch` | 上传 `accept` 中的 `.xlsx` 已替换为 `.docx`，请核对 |
| `legacy.defaultValueUnparsed` | 字符串形式的默认值无法解析 |
| `legacy.uploadRemoteUnsupported` | 上传远程直传 |
| `legacy.uploadHostConfigKept` | 上传宿主相关配置转入 `extensions.legacy.upload` |

## 6. 值迁移（运行时，不在 `migrateSchema` 内）

Schema 迁移不触碰业务数据。存量值在渲染/提交时由宿主处理：

| 旧值形态 | 新值形态 | 处理 |
|---|---|---|
| `UploadFileItem[]`（Arco 对象） | `UploadedFile[]` | 宿主提供 `services.mapLegacyUploadValue`：`file.url` 或 `file.response?.url` 或 `file.response`（字符串）作为 `url`，`file.name` 作为 `name`；无法识别的项丢弃并 `console.warn`。**真实结构待样例（阻塞项 B1/B2）** |
| 逗号拼接的 URL 字符串（业务库中） | `UploadedFile[]` | 宿主拆分；`name` 缺失时取 URL 最后一段 |
| `Date` 对象 / ISO 字符串 / 后端时间戳 | 毫秒时间戳 `number`（`valueFormat: 'timestamp'` 缺省） | 渲染器接受三种输入，输出按 `valueFormat`；后端若为秒级时间戳由宿主适配层换算 |
| 仅顶层的 `[{key,value,label,option?}]` | 全字段 `FormValues` | 宿主序列化改为遍历 `schema.nodes` 的全部 `field` 节点 |

## 7. 幂等与边界

- 对迁移结果再次调用 `migrateSchema` 必须得到相等文档（`JSON.stringify` 相等），且 `warnings` 为空（`extensions.legacy` 原样保留不重复报告）。
- 含未注册类型的迁移结果在缺省校验下为错误（`schema.node.unknownType`，渲染/提交路径保持错误级）；宿主以扩展注册表调用 `migrateSchema(doc, { registry })` 可保持幂等。
- 空白 `config: {}` 不产生任何警告。
- 嵌套深度超过 5 → 错误 `schema.layout.tooDeep`。
- 迁移器与结构校验对同一位置报告的同一问题码（重复 ID、嵌套过深）按 `path|code` 去重，只保留一条。

## 8. 实现中对本规范的修正（2026-12-23）

| 条目 | 原文 | 修正 | 原因 |
|---|---|---|---|
| §3 `type` | 未注册类型写 `extensions.legacy.type = type` | 不另存，`type` 已原样保留在节点上 | 冗余 |
| §3 `config.required` | 仅列映射 | 明确与 `rules` 合并 | 旧版渲染器有 `rules` 时忽略该开关，但设计器仍按它显示必填星号，新版按并存处理 |
| §3 `config.trigger` | 值 `change`/`blur` | 旧值为数组且含 `input`/`focus` | 对照 `FB/components/attribute-panel/WidgetConfig.vue` 的多选与 `utils/constants.js#inputEvtNames` |
| §3.1 `required` | 从 rules 中移除 | 仅移除纯 `{ required: true }` | 带自定义 `message` 的规则移除后会丢失提示文案 |
| §4 `date-picker` | `valueFormat` 缺省补为 `'timestamp'` | 等于默认即省略 | 与 §3 最小化规则及 `docs/analyze/fixtures/migrated/` 一致 |
| §4 `upload` | `rules` 列入 `extensions.legacy.upload` | 走通用规则映射 | 旧默认 `'{}'` 静默丢弃，真实规则应映射到节点 `rules` |
| §4 `grid` | `span` 原样 | 缺省补 24 | 结构校验要求 grid 区域必有 `span`；Arco `Col` 缺省即 24 |
| §1 入口 | 无 `options` | 增加 `MigrateOptions { registry, declaredNamespaces }` | 宿主扩展类型时保持幂等；`extensions.arco` 需视为已声明 |
- 迁移器为纯函数，无 IO；在浏览器与 Node 中结果一致。
