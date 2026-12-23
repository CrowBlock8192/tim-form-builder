# FormBuilder 旧 Schema 迁移规范

> 步骤 02 交付物。依据 `docs/plan/02-public-protocol-api-design.md` §4.8/§4.9，映射来源为 `form-builder-capability-matrix.md` §1/§3/§4。状态：**待审阅**。预期结果见 `fixtures/migrated/`。

## 1. 入口与流程

```ts
migrateSchema(input: unknown): MigrationResult
// { ok: true, schema, warnings } | { ok: false, errors, warnings }
```

1. **识别**：`input.schemaVersion === 1` → 原样返回 `ok: true`（幂等，仍跑结构校验）；`schemaVersion` 为其他数字 → 错误 `schema.version.unsupported`；无 `schemaVersion` 且有 `widgetsConfig` 数组 → 旧格式；其他 → 错误 `legacy.unrecognized`。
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
| `type` | `type` | 未注册类型 → 保留节点，`extensions.legacy.type = type`，警告 `schema.node.unknownType` |
| `category` | 丢弃 | 注册表提供 |
| `icon` | 丢弃 | 注册表提供 |
| `config.label` | `label` | — |
| `config.tooltip` | `tooltip` | — |
| `config.hideLabel === true` | `hideLabel: true` | 否则省略 |
| `config.required === true` | `required: true` | — |
| `config.disabled === true` | `disabled: true` | — |
| `config.hideComponent === true` | `hidden: true` | — |
| `config.trigger` | 每条规则的 `trigger` | 值 `change`/`blur`；无规则但有 `required` 时用于隐含必填规则 |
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
| `required: true` | 节点 `required: true` | 从 `rules` 中移除，避免重复 |
| `message` | `message` | 原样；含 `${label}` 占位 → 替换为节点 `label` 文本 |
| `trigger` | `trigger: [value]` | 字符串转数组 |
| `min` / `max` / `length` / `pattern` | `min` / `max` / `max`（length）/ `extensions.legacy.rule.pattern` | `pattern` 首版无通用表达，保留并警告 `legacy.rulePatternKept` |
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
| `date-picker` | `mode` 以 `-range` 结尾 → 去后缀 + `range: true`；`showTime` `format` `placeholder`；`valueFormat` 缺省补为 `'timestamp'` | `defaultValue === ''` → 省略；`defaultValue` 为字符串日期时解析为毫秒时间戳（解析失败 → 警告 `legacy.defaultValueUnparsed` 并省略）；range 模式 `defaultValue` 非数组 → 转数组 |
| `cascader` | `placeholder`；`limit > 1` → `multiple`；`strict` → `checkStrictly`；`source`（树形） | — |
| `upload` | `widgetType` → `listType`（非 `picture` 一律 `text`）；`limit > 0` → `multiple: true`，`limit` 保留；`accept` 中的 `.xlsx` **替换为 `.docx`**（旧选项表只有 `.doc`/`.xls`/`.xlsx` 且不可自由输入，`.xlsx` 必来自"docx"标签）并警告 `legacy.acceptMismatch`；`name` `draggable` `tip` 同名 | `dataSourceType: 'remote'` → 警告 `legacy.uploadRemoteUnsupported`；`actionPrefix` `action` `requestMethod` `customHeaders` `customData` `headers` `data` `hasToken` `withCookie` `autoDelete` `rules` → `extensions.legacy.upload`，警告 `legacy.uploadHostConfigKept`（这些由 `services` 接管） |
| `button` | `type` → `variant`，`status` `shape` `size`；`hideLabel` 丢弃 | 挂载注入的键若缺失，按注册表默认工厂补齐，不算警告 |
| `typography` | `type` → `variant`；`'null'` → 省略 | 同上 |
| `divider` | `orientation` `type` → `lineType`；`label` → 节点 `label` | 同上 |
| `grid` | `cols[]` → `regions[]`，`span` 原样，`widgets[]` 递归；`config.gutter` `align` `justify` → `props` | 区域 `id = ${nodeId}-r${index}`；`span` 非法 → 错误；和 ≠ 24 → 警告 |
| `tab` | `panes[]` → `regions[]`，`name` → `label`，`widgets[]` 递归；`config` 非空 → `extensions.legacy.config` | 同上 |

## 5. 迁移问题码（`legacy.*`，均为警告）

| 码 | 含义 |
|---|---|
| `legacy.unrecognized` | **错误**。既非新协议也非旧格式 |
| `legacy.ruleUnparsable` | **错误**。`rules` 字符串非法 JSON |
| `legacy.jsonUnparsable` | **错误**。`dataSourceType: 'json'` 内容非法 |
| `legacy.defaultValueConflict` | 顶层与 `config` 默认值同时存在 |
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
- 空白 `config: {}` 不产生任何警告。
- 嵌套深度超过 5 → 错误 `schema.layout.tooDeep`。
- 迁移器为纯函数，无 IO；在浏览器与 Node 中结果一致。
