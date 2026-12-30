# FormBuilder 能力矩阵

> 状态：静态审计，2026-12-23。"决策"列取值：**保留**（行为不变迁入）、**改造**（迁入但修正行为）、**待确认**（需样例或业务答复）、**延期**（不在首发）。UI 专有配置标注适配器归属：`[Arco]`。
> 路径简写：`HOST/` = `E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui`，`FB/` = `HOST/src/components/FormBuilder`。
> 样例：`docs/analyze/fixtures/legacy-flat-14-fields.json`、`legacy-grid-2col.json`、`legacy-tab-2pane.json`、`designer-default-nodes.json`。

## 1. 旧 Schema 结构

```jsonc
{
  "dataSourcesConfig": { "remote": [], "variable": {} },   // 无编辑入口、无运行时读取 → 延期
  "formConfig": { "labelAlign", "size", "layout", "autoLabel", "labelSpan", "wrapperSpan" },
  "widgetActionConfig": [],                                  // 无编辑入口、无运行时读取 → 延期
  "widgetsConfig": [ /* 节点，嵌套于 grid.cols[].widgets / tab.panes[].widgets */ ]
}
```

节点通用字段：`type`（18 种）、`category`（`layout` / `field` / `advanced`，仅用于分组）、`icon`（死字段）、`uid`（8 位，**即值 key**，持久化在 `context` 列的 JSON 字符串中）、`config`（每类控件自定义）。布局节点额外有 `cols[]` / `panes[]`。

**持久化与提交**：`cfg_center/proc_form/dialog/edit.vue:43` 以 `JSON.stringify(schema)` 写入 `context`；业务页面提交格式为 `[{ key, value, label, option? }]`，**仅取顶层字段**（嵌套在 grid/tab 内的字段是否被提交取决于各页面实现，见 §3）。

## 2. 数据流基线

### 2.1 FormDesign（`FB/FormDesign.vue`）

| 项 | 现状 | 备注 |
|---|---|---|
| props | `schema`（对象，直接持有） | — |
| provide | `formBuilderCtxKey → { schema: computedSchema.value }` | **原始快照**，非响应式引用 |
| 修改方式 | 全部**原地修改**（splice、`Object.assign`、v-model 直写节点） | `update:schema` 从未触发 |
| 样式 | 根节点 `flex flex-col h-full overflow-hidden overflow-x-auto min-w-[980px]` | Tailwind，迁入后失效 |

### 2.2 FormRender（`FB/FormRender.vue`）

| 项 | 现状 | 边界 |
|---|---|---|
| props | `schema`、`formModel`（required）、`disabled` | — |
| emits | `update:formModel`、`upload-status` | `upload-status` 仅 `initiate.vue` 消费（见上传审计 U2） |
| expose | `getSchema()`、`getValue()`、`validate()` | `getValue` 在生产代码中**未使用** |
| `validate()` | 透传 Arco `form.validate()` | 失败返回 errors 对象，成功返回 `undefined`（Arco 语义） |
| `getValue()` | `const res = await validate(); if (!res) return form.value;` | **校验失败返回 `undefined`，不抛出**（步骤 02 文档"失败时抛出"需修正） |
| 列表 key | `:key="i"`（索引） | 删除中间节点时组件状态错位 |
| 默认值 | Arco 控件内部 `defaultValue`，**不写入 `formModel`** | 未触碰字段在 `formModel` 中为 `undefined` |
| 隐藏字段 | 不判断 `hideComponent` | 始终渲染并校验 |
| 禁用 | `disabled` prop 透传给字段组件，但字段组件**只读 `config.disabled`** | 表单级 `disabled` 实际经 Arco `a-form :disabled` 级联生效（需运行验证） |

### 2.3 值写入（`FB/hooks/context.js`）

`useModelValue(uid, mode = 'dev' | 'prod')`：默认值 `0`；`mode === 'prod'` 时 `form.value[uid] = val` 原地写入宿主 `formModel`。无 `update:modelValue` 受控流。

## 3. 控件矩阵（18 类）

值类型列为 `formModel[uid]` 实际保存的类型。

### 3.1 基础字段（`baseFields`，14）

| type | 值类型 | 旧 config 已使用键 | 渲染现状 / 缺陷 | 属性面板缺口 | 决策 | 源码 |
|---|---|---|---|---|---|---|
| `input` | `string` | `placeholder`、`defaultValue`、`prefix`、`suffix`（prepend/append 插槽）、`maxLength`、`disabled`、`clearable` | 正常 | — | 保留 `[Arco]` 插槽 | `field-widgets/input-widget.vue` |
| `textarea` | `string` | `placeholder`、`defaultValue`、`minRows \|\| 2`、`maxRows \|\| 5`、`maxLength`、`disabled`、`clearable` | 正常 | — | 保留 | `textarea-widget.vue` |
| `input-number` | `number` | `defaultValue`、`min`、`max`、`step`、`precision`、`disabled`、`suffix`（有则 `hide-button`） | 正常 | 面板 `min` 固定 `:min="0"`，无法设负数 | 改造（面板） | `input-number-widget.vue` |
| `input-tag` | `string[]` | `defaultValue`、`limit`（`max-tag-count`）、`disabled`、`placeholder` | 正常 | 面板 `defaultValue` 未初始化 → 点"添加"**崩溃** | 改造（面板） | `input-tag-widget.vue` |
| `select` | `string \| string[]` | `dataSourceType`、`data.static`、`remoteSearchMethod`、`limit`（`>1` 即多选）、`allowCreate`、`allowSearch`、`defaultValue`、`disabled`、`placeholder` | `isLoading` 永不为 true；remote/json 数据源见上传联动审计 §2 | remote 无 URL 编辑 | 改造（数据源 → `DataSourceSpec`） | `select-widget.vue` |
| `radio` | `string` | `dataSourceType`、`data.static`、`direction`、`defaultValue`、`disabled` | 正常 | "开发中"（面板不可编辑选项） | 改造（面板） | `radio-widget.vue` |
| `checkbox` | `string[]` | `dataSourceType`、`data.static`、`defaultValue: []`（**在节点顶层，非 config 内**）、`disabled`、`type`（绑定了但 Arco 无此 prop） | 正常 | "开发中" | 改造（面板；`defaultValue` 位置迁移时归位） | `checkbox-widget.vue` |
| `switch` | `boolean` | `defaultChecked`（`default-checked`）、`checkedValue`（被误绑为 `:direction`）、`disabled` | 颜色需 `!important` 抵消 Tailwind | 无 `checkedValue` 编辑 | 改造（修正绑定 + 去除 Tailwind 依赖） | `switch-widget.vue` |
| `rate` | `number` | `defaultValue`、`count`、`allowHalf`、`disabled`、`size` | 正常 | — | 保留 | `rate-widget.vue` |
| `slider` | `number` | `defaultValue`、`min`、`max`、`step`、`showSteps`、`marks`（渲染为 `{}` 写死）、`disabled` | `marks` 不可配 | range 模式被注释 | 改造（去 `marks` 死配置） | `slider-widget.vue` |
| `date-picker` | `Date \| Date[]` | `mode`（6 种）、`showTime`、`format`、`defaultValue`、`disabled` | range 模式 `mode.replace('range','')` = `'date-'` 非法，**实际退化为 date range**；**无 `value-format` → 值为 Date 对象**，JSON 持久化后变字符串 | 面板 `config.mode.includes` 在 mode 未定义时抛错 | **改造**（值格式必须定义，交 Q-02） | `date-picker-widget.vue` |
| `button` | — | `type`、`shape`、`size`、`status`、`hideLabel`（由 `onMounted` `Object.assign` 写入） | 无点击处理；`emit('update:config')` 无人监听 | — | 待确认（是否保留为展示节点） | `button-widget.vue` |
| `typography` | — | `type`、`hideLabel`（挂载时写入） | 同上 | `type` 可选 `'null'` | 待确认 | `typography-widget.vue` |
| `divider` | — | `label`、`orientation`、`type`、`hideLabel`（挂载时写入） | 同上 | — | 改造（挂载副作用 → `normalize` 补默认值） | `divider-widget.vue` |

### 3.2 高级字段（`advancedFields`，2）

| type | 值类型 | 旧 config 已使用键 | 渲染现状 / 缺陷 | 属性面板缺口 | 决策 | 源码 |
|---|---|---|---|---|---|---|
| `cascader` | `string \| string[]`（`pathMode` 未设） | `dataSourceType`、`data.static`（树形）、`limit`（>1 多选）、`strict`（`check-strictly`）、`defaultValue`、`disabled`、`placeholder` | 正常 | Monaco 编辑快照**从不写回** | 改造（面板） | `cascader-widget.vue` |
| `upload` | Arco `UploadFileItem[]` | 见上传审计 §1.1 | 见上传审计 §1.4 | `customToken` 死配置；大小限制无 v-model；draggable/withCookie/autoDelete 不可编辑 | **改造（独立任务）** | `upload-widget.vue` |

### 3.3 布局（`layouts`，2）

| type | 结构 | 渲染现状 | 设计器现状 | 决策 |
|---|---|---|---|---|
| `grid` | `cols[{ span, widgets[] }]`，`config{ gutter:16, align:'stretch', justify:'start' }` | **只渲染 `col.widgets[0]`**（`layout-widgets/index.vue`） | 面板可增删列，新增列 `span = 24 - sum` 无校验（可为 0 或负）；`nested-wrapper.vue` 嵌套分支**不可用**（引用未定义 `widget`、`onWidgetCopy` 未解构） | **改造**（渲染全部子节点；布局节点 → `LayoutNode.regions[]`） |
| `tab` | `panes[{ name, widgets[] }]`，`config{}` | 渲染全部 `pane.widgets` | `tab-attribute` 面板**不可用**；嵌套同上 | **改造** |

### 3.4 通用 `config` 键（所有字段）

| 键 | 运行时 | 面板 | 决策 |
|---|---|---|---|
| `label`、`tooltip`、`hideLabel` | `a-form-item` | 可编辑 | 保留 |
| `required`、`trigger` | `required` 为真且无 `rules` 时自动生成 `[{ required: true, message: '${label}为必填项！' }]` | 可编辑 | 保留；`message` 交 i18n |
| `rules` | `JSON.parse(rules)`，**非法 JSON 抛错、非字符串 `.trim` 抛错**；显式 rules **替换**自动必填 | 编辑器被注释 | **改造**（解析失败 → `SchemaIssue`；显式 rules 与 `required` 合并策略交 Q-04） |
| `hideComponent` | **未判断** | 可编辑 | **改造**（静态 `visible`） |
| `disabled` | 字段组件读取 | 可编辑 | 保留 |
| `uid` | 值 key | 自由文本，**无唯一性校验** | **改造**（面板校验唯一 + 合法字符） |
| `type` | 决定组件 | 可切换，**保留旧 config**（残留键） | 改造（切换时重置为默认 config） |

## 4. `formConfig` 矩阵

| 键 | 默认（`defaultSchema` / `edit.vue`） | 运行时 | 面板 | 决策 |
|---|---|---|---|---|
| `layout` | `'vertical'` | `a-form :layout` | horizontal / vertical | 保留 |
| `size` | `'medium'` | `a-form :size` | 可编辑 | 保留 `[Arco]` |
| `labelAlign` | `'left'` | `a-form :label-align`（Arco 2.59 支持值待验证） | 可编辑 | 保留 `[Arco]` |
| `autoLabel` | `defaultSchema` 无；`edit.vue` 有 `true` | **渲染器未读取** | 可编辑 | **取消**（Q-05 已决：无消费方，迁移静默丢弃） |
| `labelSpan` / `wrapperSpan` | 无 | 渲染器未读取 | 可编辑 | 待确认（同上） |

## 5. 设计器交互基线

| 能力 | 现状 | 决策 |
|---|---|---|
| 控件面板 → 画布 | vuedraggable `group: 'dragGroup'`，面板 `pull: 'clone' / put: false`，`cloneWidgetConfigFromRaw`（cloneDeep + 新 uid） | 保留（vuedraggable 作为依赖，D1） |
| 画布拖动 / 排序 | `handle: '.drag-handler'`，`item-key: uid`，splice 原地修改 | 改造（受控 `update:schema`） |
| 复制 | **仅重新生成顶层 uid**，嵌套子节点 uid 重复 | **改造**（递归重生成） |
| 删除 | splice | 改造（受控） |
| 设备预览 | 桌面 / 移动（414px）切换 | 保留 |
| 全屏 | `useFullscreen` | 保留（自实现） |
| 预览 | Modal 内嵌 `FormRender`，`formModel = {}` | 保留 |
| JSON 查看 | `<MonacoEditor>` 只读 | 改造（轻量 JSON 编辑器，可编辑 + 导入/导出） |
| 清空 | `schema.widgetsConfig = []` | 保留 |
| 撤销 / 重做 / 导入 / 导出 / 保存 | **均无** | 待确认（撤销重做延期；导入导出建议首发） |
| 属性面板 | `WidgetConfig.vue` 直写节点；`FormConfig.vue` 直写 `formConfig` | 改造（受控） |
| 国际化 | `useCustomI18n`（宿主） | 改造（内置文案 + 注入） |
| 保存 | 由宿主 `edit.vue` 完成 `JSON.stringify` | 保留（设计器不负责持久化） |

## 6. 渲染器运行约束（已核对 Arco 2.59.0 源码）

| 项 | 结论 | 对新包 |
|---|---|---|
| `form.validate()` | 永不 reject；失败 resolve errors 对象 | `validate()` 返回 `{ valid, errors }`，不抛 |
| 默认值 | 不写入 `formModel` | 渲染器挂载时**主动**把 `defaultValue` 写入 `modelValue`（不覆盖已有值） |
| `disabled` 级联 | `form-item.computedDisabled = props.disabled ?? formCtx.disabled` → 所有控件含 upload | 表单级 `disabled` 用 `a-form :disabled`，字段级用 `a-form-item :disabled` |
| 组件解析 | 包产物经 `resolveComponent` 查找，宿主无全局 Arco | **显式 import 全部 Arco 组件 / 图标 / `Message`** |
| 单实例 | 宿主 `main.js` 对 `Table.setup` 打补丁 | peer + external，步骤 04 V2 验证 |

## 7. 决策记录

| # | 决策 | 依据 |
|---|---|---|
| R1 | 18 类节点首发全部迁入，无删除 | 样例覆盖 14 类；业务页面无自定义控件（`customFields: []`） |
| R2 | `uid` 原样保留，包内生成器保持 8 位格式 | `uid` 是持久化 value key，变更即破坏存量数据 |
| R3 | 值格式显式化：`date-picker` 产出字符串（`value-format`），`upload` 产出 `UploadedFile[]` | 现状 Date 对象 / `UploadFileItem[]` 均不可 JSON 往返 |
| R4 | `button` / `typography` 保留为 `DisplayNode`，不写值 | 现状无行为，但 14 字段样例含 `divider`，三者同类 |
| R5 | 旧 Schema 中 `dataSourcesConfig` / `widgetActionConfig` / `actions` 非空 → `SchemaIssue` | 联动未实现，不能静默丢弃 |
| R6 | 设计器与渲染器均改为受控（`update:schema` / `update:modelValue`） | 原地修改无法支持受控宿主与撤销 |
| R7 | 面板"开发中"功能（radio/checkbox 选项、slider range）首发补齐选项编辑，range 延期 | 样例中 radio/checkbox 均用默认选项，业务无法自定义即不可用 |
| R8 | `icon` 字段迁移时忽略 | 死字段 |

## 8. 交步骤 02 的协议问题

| # | 问题 | 来源 |
|---|---|---|
| Q-01 | 嵌套字段是否参与业务提交（现状仅顶层） | §1、§3.3 |
| Q-02 | `date-picker` 值格式（`value-format` 默认值、range 值为 `[start, end]` 还是字符串） | §3.1 |
| Q-03 | `select` 多选阈值：现状 `limit > 1` 即多选，新协议是否改为显式 `multiple` | §3.1 |
| Q-04 | 显式 `rules` 与 `required` 的合并策略（现状替换） | §3.4 |
| Q-05 | `autoLabel` / `labelSpan` / `wrapperSpan` 是否进入 `form` 配置或归宿主 | §4 |
| Q-06 | `checkbox.defaultValue` 位于节点顶层（非 config）的迁移兼容 | §3.1 |
| Q-07 | 自定义校验 `validators` 的注册键与 rules 的对应方式 | 步骤 02 §4.6 |
| Q-08 | `getValue()` 失败语义：返回 `undefined`（现状）还是 `{ valid, values }` | §2.2、§6 |
| Q-09 | 索引 key → `node.id` key，是否需要 `:key` 兼容 | §2.2 |
| Q-10 | 设计器导入 / 导出 JSON 是否首发 | §5 |

## 9. 需运行验证清单

| # | 项 | 静态结论 | 验证方法 |
|---|---|---|---|
| T1 | 表单级 `disabled` 是否经 Arco 级联到 upload / date-picker / cascader | 源码推断为是 | 挂载 `FormRender disabled` 并检查控件 |
| T2 | `validate()` 失败返回值形态 | errors 对象 | 控制台断言 |
| T3 | `defaultValue` 是否写入 `formModel` | 否 | 挂载后 `Object.keys(formModel)` |
| T4 | grid 内第 2 个及以后的子控件是否渲染 | 否 | 用 `legacy-grid-2col` 变体（col 放 2 个控件） |
| T5 | 复制嵌套节点后 uid 是否重复 | 是 | 复制 grid 后检查 |
| T6 | `date-picker` 值经 `JSON.stringify` 后的形态 | ISO 字符串 | 选择日期后序列化 |
| T7 | 隐藏（`hideComponent`）字段是否校验 | 是（未判断） | 必填 + 隐藏，`validate()` |
| T8 | `upload-status` 失败后 `allowSubmit` 是否锁死 | 是 | 模拟上传失败 |
| T9 | `switch` 在无 Tailwind 环境下的样式 | 需验证 | 新包消费示例 |
| T10 | 设计器切换 `type` 后残留 `config` 键是否影响渲染 | 需验证 | input → select |
