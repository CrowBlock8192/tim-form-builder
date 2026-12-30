# FormBuilder API 契约（首发 Vue 3 + Arco）

> 步骤 02 交付物。依据 `docs/plan/02-public-protocol-api-design.md` §4.2/§4.3/§4.6/§4.7，类型以 `form-builder-schema-spec.md` 为准。状态：**待审阅**。组件名暂用 `FormDesigner` / `FormRenderer`，最终导出名由步骤 03/04 确定。

## 1. 设计器 `FormDesigner`

```ts
interface DesignerProps {
  schema: FormSchema                       // 必填；设计器绝不修改该对象
  registry?: WidgetRegistry                // 缺省为内置 18 类 + Arco 视图
  services?: DesignerServices              // 见 §3
  locale?: 'zh-CN' | 'en-US' | string
  readonly?: boolean
}
interface DesignerEmits {
  (e: 'update:schema', next: FormSchema): void   // 一次用户操作一次完整快照
  (e: 'select', id: string | null): void
  (e: 'issues-change', issues: SchemaIssue[]): void
}
interface DesignerHandle {
  getSchema(): FormSchema                   // 快照
  validateSchema(): SchemaIssue[]
  importSchema(raw: string): { ok: boolean; issues: SchemaIssue[] }  // 解析 + 校验，失败不改画布
  undo(): void; redo(): void                // 由视图层基于快照实现；容量 50
}
```

- 更新入口唯一：拖放、排序、复制、删除、属性编辑、类型切换、JSON 导入都经 `applyChange(next)` 生成**新对象**，未修改节点保持引用相等（便于 memo）。
- 复制节点及其全部后代重新生成 `id`；切换 `type` 时用注册表默认工厂**重置** `props`，`label`/`id` 保留。
- `id` 编辑：面板实时校验唯一性与 `^[A-Za-z0-9_-]{1,64}$`，不合法时不提交变更并高亮。
- 选中节点在新 Schema 中不存在 → 清除选择。`readonly` 为真时禁用全部编辑入口，保留查看。
- 面板不再依赖 Monaco：JSON 面板为 `textarea` + `JSON.parse` + 行列错误定位。
- 不依赖 `Message`：所有提示在面板/画布内渲染（`a-alert`）。

## 2. 渲染器 `FormRenderer`

```ts
interface RendererProps {
  schema: FormSchema
  modelValue?: FormValues                   // 提供 → 受控
  defaultValues?: FormValues                // 非受控初始化
  disabled?: boolean
  services?: FormServices
  registry?: WidgetRegistry
  locale?: string
}
interface RendererEmits {
  (e: 'update:modelValue', values: FormValues): void
  (e: 'change', change: ValueChange): void         // { values, fieldId?, reason }
  (e: 'uploading-change', uploading: boolean): void
  (e: 'issues-change', issues: ValidationIssue[]): void
}
interface RendererHandle {
  getSchema(): FormSchema
  getValues(): FormValues                   // 永远返回快照
  setFieldValues(patch: FormValues, reason?: ValueChange['reason']): void  // 受控模式下等价于发出 update 候选
  validate(fieldIds?: string[]): Promise<ValidationResult>
  reset(): void
  isUploading(): boolean
  scrollToIssue(issue: ValidationIssue): void
}
```

- `ValueChange.reason` 扩展为 `'input' | 'linkage' | 'reset' | 'upload' | 'init'`；`init` 仅用于初始化补默认值时通知受控父组件，且每个字段最多一次。
- 受控/非受控模式在挂载时确定；运行中从"提供 `modelValue`"变为"不提供"触发开发期警告并重新初始化。
- 隐藏字段：不渲染、不校验、`getValues()` 保留其值；禁用字段：渲染、校验、保留值。提交前建议调用方调用 `validate()` 并以 `valid` 为准。
- `validate()` 永不因"校验不通过" reject；仅当 `services.validators` 中的校验器抛出异常时 reject（`Error` 带 `fieldId`）。
- `validate()` 对 `status === 'uploading'` 的上传字段返回 `upload.inProgress`，对 `status === 'error'` 的字段返回 `upload.failed`。
- 渲染器挂载时把节点 `defaultValue` 写入缺失（`undefined`）的字段；`null`/`''`/`false`/`0`/`[]` 视为已有值。
- 区域内全部节点渲染；布局嵌套深度上限 5（超出报 `schema.layout.tooDeep`）。

## 3. 服务注入

```ts
interface FormServices {
  upload?: (file: File, ctx: UploadContext) => Promise<UploadedFile>
  removeFile?: (file: UploadedFile, ctx: { fieldId: string; signal: AbortSignal }) => Promise<void>
  providers?: Record<string, (params: JsonObject, values: FormValues, signal: AbortSignal) => Promise<JsonValue>>
  validators?: Record<string, (value: JsonValue | undefined, values: FormValues) => Promise<string | undefined> | string | undefined>
  t?: (key: string, params?: Record<string, unknown>) => string
  mapLegacyUploadValue?: (raw: unknown) => UploadedFile[]      // 旧 UploadFileItem[] → UploadedFile[]
}
interface DesignerServices { t?: FormServices['t']; providers?: Record<string, unknown> }  // 设计器仅用于校验 providerId 是否已声明
```

- 存在 `upload` 节点而未注入 `services.upload`：渲染器在字段位置显示配置错误 `service.upload.missing`，`validate()` 返回该错误，不发起任何请求。
- `services` 变化（引用替换）在下一 tick 生效；进行中的上传不受影响。
- 包内不得出现 `axios`、`getToken`、固定 URL；宿主示例在 `examples/vue-arco` 中演示用 `fetch`/axios 实现并透传 `signal` 与 `onProgress`。
- 内置文案：`zh-CN` 缺省，`en-US` 可选；key 沿用中文原文以减少迁移成本；`services.t` 优先于内置表。

## 4. 注册表

```ts
interface WidgetTypeMeta {
  type: string                                   // 'input' | ... | 'business:department'
  kind: 'field' | 'layout' | 'display'
  category: string                               // 面板分组
  defaultValue?: () => JsonValue                 // 创建节点时的默认值
  defaultNode?: () => Partial<FormNode>          // 默认 props 工厂
  validateNode?: (node: FormNode) => SchemaIssue[]
  valueType: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'file' | 'none'
  serialize?: { toStorage?: (v: JsonValue) => JsonValue; fromStorage?: (v: JsonValue) => JsonValue }
}
interface WidgetRegistry {
  meta: Record<string, WidgetTypeMeta>           // 框架无关，由 core 提供
  views: Record<string, { renderer: Component; designer?: Component; propsEditor?: Component }>  // 由适配器包提供
  overwrite?: string[]                           // 显式允许覆盖的类型
}
```

- 重复注册默认抛错；需覆盖的类型必须在 `overwrite` 中声明。
- 适配器专有配置放在 `extensions[namespace]`；适配器经 `ViewRegistry.namespaces` 声明命名空间，校验方将其传入 `validateSchema` 的 `declaredNamespaces`（设计器已自动接线）；`legacy` 与 `business:*` 始终放行，未声明则给 `schema.extension.unknownNamespace` 警告。

## 5. 上传运行时（独立任务实现，契约先定）

```ts
interface UploadedFile { name: string; url: string; id?: string }
interface UploadContext { fieldId: string; signal: AbortSignal; onProgress: (percent: number) => void }
interface UploadItem { file: UploadedFile; status: 'uploading' | 'done' | 'error'; percent?: number; error?: string; retry(): void; abort(): void }
```

- `UploadItem[]` 只存在渲染器内部状态；`FormValues[id]` 始终是 `UploadedFile[]`（仅 `done` 的文件）。
- `uploading-change` 在任一字段进入/离开 `uploading` 状态时发出；卸载时 abort 全部进行中请求。
- 删除：先调用 `removeFile`，成功后才从值中移除；失败保留并显示 `upload.removeFailed`。
- 多文件并发上限 3（排队），可由 `props.maxConcurrent` 调整（待上传任务确认）。
- 类型/大小限制：`accept` 在选择时过滤；`maxSizeMb` 超限直接标记 `error`，不调用 `upload`。

## 6. 旧 API → 新 API 映射

| 旧（`FB/FormDesign.vue` / `FormRender.vue`） | 新 | 说明 |
|---|---|---|
| `<FormDesign :schema="obj" />` 原地修改 | `<FormDesigner v-model:schema="schema" />` | 宿主 `edit.vue` 保存时 `JSON.stringify(schema)` |
| `provide(formBuilderCtxKey)` | 无；内部实现细节 | — |
| `:formModel="obj"`（必填、原地写） | `v-model:modelValue="values"` 或省略（非受控） | — |
| `:disabled` | `:disabled` | 语义同 |
| `@upload-status` | `@uploading-change` | 失败也发出 |
| `validate()` → Arco errors / `undefined` | `validate()` → `{ valid, issues }` | 不抛 |
| `getValue()` → 值 / `undefined` | `validate()` 后 `getValues()` | 兼容封装见步骤 05 |
| `getSchema()` | `getSchema()` | 快照 |
| `formModel[uid]` 为 `UploadFileItem[]` | `FormValues[id]` 为 `UploadedFile[]` | 回显时宿主用 `mapLegacyUploadValue` 或直接提供 `UploadedFile[]` |
| `formModel[uid]` 为 `Date` | 毫秒时间戳 `number`（`valueFormat: 'timestamp'` 缺省） | 存量 ISO 字符串、后端时间戳均可作为输入 |
| 业务 `[{key,value,label,option?}]` 提交格式 | 业务适配层用 `getValues()` + `getSchema()` 自行组装；`@tim-form/form-builder` 提供 `serializeLegacy(values, schema)` 工具（步骤 05） | 内置 `serializeFormValue` 不存在 |

## 7. 错误与诊断约定

- 结构问题：`SchemaIssue { path, code, message, severity: 'error' | 'warning' }`，`path` 为 JSON Pointer。
- 运行时校验：`ValidationIssue { fieldId, code, message }`。
- 服务错误：`upload`/`removeFile`/`providers` reject 时渲染器捕获并转为字段级 `ValidationIssue`，同时 `console.warn` 一次（含 `fieldId`），不再向上抛。
- 开发期警告使用 `console.warn`，带 `[form-builder]` 前缀；生产构建保留（体积小，便于排查）。
