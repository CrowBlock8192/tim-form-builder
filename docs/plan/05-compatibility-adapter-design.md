# 步骤 05 兼容性与扩展适配详细设计

> 状态为已收到审阅回复。依据步骤 02、03、04 的设计，制定字段映射与兼容性验收方案。

## 1. 目标与范围

首发支持 Vue 3 + Arco Design，覆盖设计器、渲染器、布局和扩展接口。后续支持 Vue 3 + Element Plus 和 React + Ant Design。Vue 2 不纳入支持范围。

## 2. 前置条件

采用四包架构、ESM 和类型声明。公共 Schema 使用框架无关语义。上传由独立任务实现并纳入首发，复杂联动预留注册接口，执行器由独立任务实现。

## 3. 现状分析

现有控件直接依赖 Arco 表单项、属性、事件和样式。FormRender 与字段组件通过 uid 关联值。旧 Schema 使用 widgetsConfig，嵌套布局使用 cols 和 panes。适配时需转换配置与值，并保留旧 ID。

## 4. 方案设计

### 4.1 适配职责

核心维护字段类型、规则、布局和数据源协议。Vue 集成层维护生命周期、值和受控事件。Arco 适配层负责字段视图、属性面板、表单容器、错误展示及样式。显式导入 UI 组件。

适配器注册项提供字段类型、默认配置、配置检查、渲染组件、属性编辑组件及值转换。重复注册需显式覆盖。未知类型保留配置并报告错误，提交前检查能力是否可用。

### 4.2 字段能力矩阵

| 类别 | 首发字段 | 验证重点 |
|---|---|---|
| 文本 | input、textarea、input-tag | 空值、标签数组、输入事件 |
| 数值与开关 | input-number、slider、rate、switch | 0、false、范围和数组值 |
| 选择 | select、radio、checkbox、cascader | 单选、多选、树形选项 |
| 日期 | date-picker | 日期格式、范围、清空值 |
| 布局 | grid、tab | 嵌套、区域顺序、24 列栅格和 ID |
| 展示 | button、typography、divider | 不产生填写值，动作通过注册接口处理 |
| 上传 | upload | 服务注入、进度、取消、失败、删除和回显 |

值类型按步骤 02 的协议统一。适配器声明具体支持能力，无法映射的配置提供可定位的诊断。

### 4.3 值与校验

适配器将 UI 事件转换为统一值，通过 Vue 集成层发出 update:modelValue 和 change。校验语义由核心定义，适配器展示错误并传递触发时机。隐藏字段保留值并跳过校验，禁用字段保留值并参与校验。表单级禁用和字段级禁用取逻辑或。

### 4.4 上传与联动

上传视图调用宿主注入的服务，认证及响应转换由宿主负责。上传中拦截提交，失败保留可重试状态，删除失败保留原值。独立任务需覆盖多文件与取消场景。

联动预留 reactions、数据源及执行器注册位置。没有执行器时报告配置未启用。后续任务验证依赖排序、循环、异步竞态、失效选项清理和条件撤销。

### 4.5 后续适配

Element Plus 使用独立 Vue 适配包，复用 Vue 集成层。React 使用独立视图和 Ant Design 适配包。两端使用同一通用 Schema 和值样例验证字段语义。UI 专有配置使用命名空间扩展并报告能力差异。

## 5. 文件变更清单

计划修改 E:\Npm Public\tim-form-builder\packages 下的 vue、vue-arco 和 core，新增适配注册、字段映射及协议检查。消费示例位于 E:\Npm Public\tim-form-builder\examples\vue-arco。能力矩阵与样例保存在 E:\Npm Public\tim-form-builder\docs\analyze。

## 6. 接口与类型变更

沿用 FormSchema、FormValues、FormServices 和 ValidationResult。视图注册接口按字段类型查找渲染器及编辑器。适配器返回支持能力和配置问题。服务函数保留在运行时注册表中。

## 7. 迁移步骤

1. 建立字段能力矩阵和通用样例。
2. 迁移 Arco 基础字段、布局和属性编辑器。
3. 接入受控值、校验及上传服务，预留联动执行接口。
4. 使用旧 Schema 样例核对迁移结果。
5. 后续以 Element Plus 和 React + Ant Design 验证协议复用。

## 8. 测试计划

计划覆盖字段值转换、嵌套布局、隐藏与禁用、默认值、校验和上传异常。检查未知字段与未启用联动的诊断。使用独立消费示例验证 Vue 和 Arco 支持范围，后续复用同一组 Schema 验证其他适配器。

## 9. 验收标准

- 首发字段具备配置和渲染映射，能力差异有记录。
- 同一 Schema 的默认值、校验和填写值符合公共协议。
- 上传服务可替换，联动扩展位置可识别未启用状态。
- 适配层独立于业务仓库，核心独立于 UI。
- 版本支持范围依据实际消费验证公布。

## 10. 风险与回滚

不同 UI 的事件、日期和校验语义可能不同。以适配层转换并记录差异。迁移保留旧 Schema 备份，业务切换失败时恢复原组件或已验证的包版本。

## 11. 审阅确认

1. 已接受统一字段能力矩阵及未知能力诊断。
2. 已接受上传独立任务和复杂联动预留接口的安排。
3. 已接受后续以 Element Plus 和 React + Ant Design 协议复用验证。

## 12. 实施记录与决议（渲染链迁移）

| # | 决议 | 说明 |
|---|---|---|
| A1 | 渲染器分层：`vue` 层 `useFormRenderer()` composable（值存储、受控/非受控、默认值 init、校验编排、上下文注入）+ `NodeView` 渲染函数分发；`vue-arco` 层 `FormRenderer.vue`（a-form 容器）+ 18 类视图 | Vue 层无 UI 依赖、无 SFC（渲染函数实现），声明产物不依赖 vue 语言工具 |
| A2 | 校验由核心执行：`core/runtime/values.ts`（`validateValues` / `validateFieldValue` / `resolveEffectiveRules`），Arco 仅展示错误（form-item `error` + `validate-status`） | 落实规范 §5：required 隐含规则 + 显式 rules 追加（Q-04 合并决议）、隐藏跳过、`false`/`0` 有值；问题码精确到 `rule.required/type/min/max/custom/validator.missing` |
| A3 | core 增加 `platform.d.ts`：`AbortSignal`/`File` 最小环境声明 | 契约签名需要平台类型而 core 不含 DOM lib（03 步 A5）；与宿主 lib.dom 同名合并，Node 20 与浏览器原生提供 |
| A4 | 上传占位视图：未注入 `services.upload` 显示配置错误并在 `validate()` 返回 `service.upload.missing` | 契约 §5 行为先行；上传运行时（状态机、并发、重试）留独立任务 |
| A5 | provider 数据源首发实现挂载时单次加载；重新加载随联动任务接入 | 规范 §4：provider 协议保留、执行最小化 |
| A6 | 旧缺陷随迁移修正：grid 渲染全部子节点（原只渲染首列首个）、列表 key 由索引改 `node.id`、挂载 `Object.assign` 默认值副作用改为 builtin `defaultNode` 工厂、去除 Tailwind 依赖与 `!important` 技巧 | 能力矩阵 §3/§5 对应行 |
| A7 | 日期值为毫秒时间戳：视图内完成 Arco `Date` ↔ 毫秒互转，`format` 仅影响展示 | 迁移规范决议（`date-picker` valueType `number`） |
| A8 | 节点基础样式进 `vue-arco/src/style.css`（`.fb-node` 间距、`.fb-form-item`、`.w-full`），随主包汇总样式分发 | 旧 Tailwind 类在包环境失效 |
| A9 | `hidden`/`hideLabel`/`tooltip` 上移到 `NodeBase` | 展示节点同样需要 label 显隐；FieldNode 不再重复声明 |

已落地：渲染链全量（18 类视图 + 值运行时 + 校验 + 上下文），主入口导出 `FormRenderer`；`examples/vue-arco` 升级为迁移样例真实渲染（受控值实时展示、校验/重置按钮）。验证：`pnpm build` / `pnpm typecheck` 全绿；Edge 无头截图确认 14 节点样例（含上传占位告警）渲染正常。待办：vitest 基建（步骤 06）、设计器（FormDesign + 拖拽 + 属性面板）、上传运行时、联动执行器、`services.t` 内置文案表。

## 13. 实施记录与决议（设计器迁移）

| # | 决议 | 说明 |
|---|---|---|
| A10 | 设计器分层：`vue` 层 `useFormDesigner()`（受控快照唯一入口 `applyChange`、历史栈 50、选中态、`importSchema`）+ `designer/ops.ts` 不可变树操作（`patchNode`/`removeNode`/`insertAfter`/`replaceList`，未修改节点保持引用相等）；`vue-arco` 层三栏 UI | 契约 §1 落实；props.schema 绝不被修改 |
| A11 | 画布 WYSIWYG 复用渲染器视图：设计器提供设计态渲染上下文（内部值存储 + `showHidden: true`），字段/展示视图零改动渲染；布局节点用设计器专用结构（区域可拖入） | 隐藏节点在画布仍渲染（否则无法取消隐藏）；渲染器运行时不受影响 |
| A12 | 拖放受控化：vuedraggable 以 `v-model`（computed get/set → `replaceList`）接入，面板 `pull: clone` 由克隆工厂经 `createNode` 生成全新 id 节点；列表 key 用 `node.id`（修正旧索引 key） | 已知偏差：跨容器拖放会依次发出源/目标两次快照，均为合法 Schema |
| A13 | `vuedraggable` 为 UMD 产物，库构建必须外部化（打包即产生运行时 `require("vue")` 崩溃）；消费者经其 `module` 字段解析 ESM | 曾致示例整页崩溃；已列入 vue-arco vite external |
| A14 | 属性面板：未选中 → 表单配置（layout/size/labelAlign）；选中字段 → 基础属性（id 唯一性与 `^[A-Za-z0-9_-]{1,64}$` 校验、label/tooltip/hideLabel/required/disabled/hidden）+ 校验规则 JSON（提交时追加在必填之后）+ 类型属性；布局/展示 → 类型属性 | 18 类类型编辑器仅覆盖迁移规范定义的 props 键；select/radio/checkbox 选项编辑首发补齐（R7）；grid 列管理（span/增删列）、tab 页签管理；JSON 编辑失败就地报错不改画布 |
| A15 | 工具栏：设备切换（414px）、全屏（原生 requestFullscreen，不引 vueuse）、撤销/重做、预览 Modal（内嵌 `FormRenderer` + 校验取值）、Schema JSON（textarea + `JSON.parse` + 结构校验，弃用 Monaco）、清空（popconfirm） | 契约 §1"面板不依赖 Monaco"落实；导入失败只提示不改画布 |
| A16 | `WidgetTypeMeta` 增加 `title?: string`（设计器显示名），内置 18 类补齐中文名 | 框架无关；i18n 后续经 `services.t` 覆盖 |
| A17 | 提示一律就地渲染（a-alert / popconfirm / 面板内错误），不依赖全局 Message；图标暂用文本按钮 | 契约 §1；Arco 图标接入与 i18n 列入待办 |
| A18 | Vue 3.3 已知限制：`FormSchema`（递归 JSON 树）参与 `watch` 泛型或 `ref()` 深层 unwrap 会触发 TS2589，分别以 `unknown` 断开推断、`shallowRef` 规避 | 后续升级 Vue 3.4+ 可复评 |

已落地：设计器全量（组件面板、画布拖放/选中/复制/删除/排序、属性面板 18 类编辑器、工具栏、预览、Schema 导入导出、撤销重做），主入口导出 `FormDesigner`；示例增加设计器页签（受控 `v-model:schema`）。验证：`pnpm build` / `pnpm typecheck` 全绿；Edge 无头截图确认三栏布局与 14 节点画布渲染正常。待办：Arco 图标接入、`services.t` 文案、嵌套拖放交互打磨、上传运行时、联动执行器、vitest 基建（步骤 06）。

## 14. 实施记录与决议（样式还原与面板补齐）

评审反馈：① 布局组件画布视觉与旧版不一致；② 组件设置/表单设置缺项。原因与处置：

| # | 决议 | 说明 |
|---|---|---|
| B1 | 样式改用 SCSS：根 devDeps 加 `sass`（2.3），`vue-arco/src/style.scss` 按旧 `styles/index.scss` 逐条翻译（虚线节点框、左上类型角标、右上 id 角标、选中 2px 主色边框、悬浮主色浅底、栅格列灰底 / 页签绿底、面板折叠 3D 箭头、ghost） | 旧 scss 深度依赖宿主 Tailwind 原子类，不能原样拷贝；翻译时同步去除 Tailwind/`!important` 依赖。产物仍为 `dist/style.css`，导出路径不变 |
| B2 | 画布字段/展示节点加透明遮罩层（`.fb-design-node__overlay`，迁移自旧 `wrapper-col::after`）拦截控件聚焦/输入，点击即选中 | 参考旧实现；拖拽柄与操作按钮 z-index 高于遮罩保持可点 |
| B3 | 拖放改为受控三原语：列表 `:model-value` 单向 + `@change`（added/removed/moved）→ `insertIntoList` / `removeFromList` / `moveInList`；废弃 v-model computed 绑定 | v-model 模式期望自持数组，与 props 派生数组失同步导致克隆拖入回弹（评审实测）；跨列表拖放仍产生两次快照（已知偏差） |
| B4 | 设计器内部维护 `current` 最新快照（`applyChange` 立即更新），连续操作不依赖父组件重渲染时序 | 修复跨列表拖放 removed→added 基于过期 Schema 产生重复节点的隐患 |
| B5 | 协议 props 键补齐（旧面板有、渲染视图绑定的键）：`width`（8 类）、`readonly`（6 类）、`showWordLimit`（input/textarea）、`clearable`（select/date-picker/cascader/input-number/input-tag，迁移自旧 `allowClear`，与 input 系命名统一）；迁移器 `take()` 同步补键 | 渲染视图已绑定；`width` 纯数字按 px 处理（`views/width.ts`，兑现旧面板提示语义） |
| B6 | 属性面板补齐：**默认值编辑**（按 valueType 分控件，日期毫秒时间戳双向转换）、**校验触发时机**（change/blur 多选，写入全部规则 trigger，必填时按迁移器约定补显式 required 规则）、**组件类型切换**（同 kind 内切换，props/source/regions 按注册表默认工厂重置，label/id 保留——既有协议决议） | |
| B7 | 表单设置补 `labelSpan`/`wrapperSpan`：迁移器已归入 `form.extensions.arco`，属性面板（horizontal 布局时显示）与 `FormRenderer`（`label-col-props`/`wrapper-col-props`）打通；`autoLabel` 维持 Q-05 取消决议 | |
| B8 | 修复 `resolveEffectiveRules` 重复必填：显式 required 规则存在时不再生成隐含必填（迁移器对 required+trigger 的产物是"标志 + 显式规则"，此前会校验两次报两条相同问题） | |

验证：`pnpm build` / `pnpm typecheck` 全绿；Edge 无头截图确认画布视觉（虚线框/角标/区域底色）与旧版对齐。拖拽排序与遮罩选中需人工在浏览器确认。

### 14.1 面板拖入画布修复（人工复测反馈）

| # | 决议 | 说明 |
|---|---|---|
| B9 | **根因**：vuedraggable 的 `clone` 回调入参是面板列表元素（`{ type, meta }` 对象），而非类型字符串；原实现按字符串查注册表 → `builtinTypes["[object Object]"]` 未命中抛错 → 拖拽回弹（点击添加不受影响，因为走的是 `element.type`）。修正为从元素对象取 `type` | 运行时证据来自 playwright-core（根 devDep，驱动系统 Edge 无头）真实拖拽复现的 pageerror；修复后自动化验证：拖入 14→15、拖拽柄排序首节点 id 变化、点击输入框位置焦点未抢占（`activeElement` 为 BODY）且节点选中 |

### 14.2 设计态显示兜底（画布观感对齐旧版）

业务上 label 拖入后必填写，空标签只存在于「拖入 → 填写」的设计过渡态；旧版生产同样兜底只是设计与生产共用 `widget-renderer/index.vue` 的附带结果，非有意设计。**2026-12-28 修订（B10）**：实际使用中 Schema 的 label 不可控（后端/宿主直出、迁移遗漏），生产渲染缺标签只剩值区，可用性受损——标签兜底改为渲染器默认行为，设计/生产一致回落 `metas[type].title`；占位提示兜底（B11）维持仅设计态（placeholder 是提示不是语义，生产全覆盖「请输入」是噪音）。

| # | 决议 | 说明 |
|---|---|---|
| B10 | **标签兜底**：渲染上下文增加 `designing?: boolean`（仅设计器画布上下文置 true）；`FieldFormItem` 在 label 缺省时回落 `metas[type].title`（复用 A16 显示名表，等价旧版 `label \|\| TranslationWidget[type]` 渲染时兜底）。**2026-12-28 修订：不再区分设计/生产，生产渲染同样兜底**（原「生产不受影响」作废，理由见 14.2 引言）。属性面板「标签」输入框以类型显示名作 placeholder 引导填写 | 必填消息维持 core `label ?? type` 不动（评审决议：业务必填写 label，无需中文兜底）；`hideLabel` 显式隐藏仍优先于兜底 |
| B11 | **占位提示兜底**：`WidgetTypeMeta` 增加 `placeholder?: string`（设计态默认占位提示）；内置 6 类输入型补齐——input/textarea/input-tag「请输入」、input-number「请输入数字」、select/cascader「请选择」；视图经 `views/placeholder.ts` 的 `usePlaceholder` 解析（props.placeholder 已配置优先，仅设计态回落）。date-picker 不设：Arco locale 自带「请选择日期」回落，不与 locale 机制冲突 | Arco 的 input/select 等组件 placeholder 是无默认值 prop，未配置即空白；旧版画布的观感来自宿主 ConfigProvider，协议侧不可依赖 |

验证：`pnpm build` / `pnpm typecheck` 全绿；playwright-core Edge 无头自动化（vite --force 隔离服务）：6 类控件画布标签/占位断言全过、已配置 placeholder 优先生效、渲染器页签（可见 pane 范围）无占位/标签注入；截图确认画布观感与旧版一致。（「无标签注入」已随 B10 2026-12-28 修订放开，该轮验证记录仅反映当时决议）

### 14.3 属性面板输入修复与提示预设

问题（人工复测反馈）：① 标签输入内容后无法删除；② 面板「标签」「占位提示」输入提示未体现画布预设值。

| # | 决议 | 说明 |
|---|---|---|
| B12 | **删除失效双根因**：其一，Arco Input 为半受控实现——`computedValue = props.modelValue ?? 内部值`，`change` 仅在 blur 且值 ≠ preValue 时发出；面板只绑 `:model-value` + `@change`，输入中间值从未进入 Schema，blur 时 computedValue 回落旧 props 值与 preValue 相等 → `change('')` 永不发出 → 清空无法提交。其二，`setCommon` 删除分支是「整份节点拷贝去掉 key 后经浅合并 patchNode」，patch 缺 key 无法覆盖旧值 → 标签/标签提示清空与隐藏标签/必填/禁用/隐藏开关关闭全部失效 | 修复：文本输入改绑 `@update:model-value` 每次输入提交（中文输入法经 Arco composition 保护不受影响）；`setCommon` 删除语义改为显式 `{ [key]: undefined }` 覆盖（与 switchType 同一约定）；DisplayPropsEditor 文字类同步改绑并规范 `'' → undefined` 使清空回落视图预设。代价：文本输入每击键一条历史快照（旧版 v-model + watch 同粒度，可接受） |
| B13 | **提示预设化**：面板「标签」「占位提示」输入框 placeholder 改为画布可见预设值（`metas.title` / `metas.placeholder`，FieldPropsEditor 经 `useRendererContext` 取 meta）；input-number 补占位提示编辑器（6 类输入型此前唯缺该行） | a-input-number 等非文本控件存在同类半受控清空问题，未在本轮处理，随嵌套拖放交互打磨任务跟进 |
| B14 | **面板开关行横排**：全部开关行统一「label 左、控件右」单行——AttributePanel 公共属性 4 行 + FieldPropsEditor 23 处纯开关行直接套 `.fb-switch-row`，switch 节点「默认值」行按类型条件套用。工具类规则：行内 flex + `.arco-form-item-content` 层 `justify-content: flex-end`。旧面板该行用 Tailwind 原子类（`!flex`/`!items-center`），本包无 Tailwind 编译环境，等价能力以包内 SCSS 承载。**作用域仅属性面板**：规则嵌套在 `.fb-attr-panel` 下，类名外溢（画布/消费方/未来组件）不产生样式 | 右对齐必须落在直接持有控件的 `.arco-form-item-content`：Arco 将 wrapper-col/content-wrapper 拉伸占满整行，加在 wrapper-col 上没有可分配空隙。运维注意：样式经主包 `style.css` 构建期汇总，改 SCSS 后需重建 vue-arco **与主包**两层 dist。验证不变量：面板中任何含 `.arco-switch` 的 form-item 必须带该类（6 类节点 40 行实测通过；同类名 DOM 移出面板后计算样式不受影响） |
| B15 | **属性面板分段对齐旧版**：字段节点分「基础属性 / 常用属性 / 规则校验」三段（居中分隔线，对齐旧版 WidgetConfig）——基础属性 = 组件类型/字段标识/标签/标签提示（勾选隐藏标签后提示行隐藏，对齐旧行为）；常用属性 = 类型专属编辑器 + 隐藏标签/禁用/静态隐藏开关；规则校验 = 必填/规则 JSON/触发时机，仅字段类显示。布局/展示节点只有基础属性 + 常用属性两段（旧版规则校验组对其隐藏已等效）。「节点 id」更名「字段标识」（纯叫法对齐） | 有意偏差两处：禁用/静态隐藏留在公共开关区不散回类型面板（B5/B6 协议统一决议）；「静态隐藏」不沿用旧名「隐藏组件」（语义不同，hidden 为静态隐藏，改名会以措辞掩盖协议差异） |
| B16 | **常用属性行序逐类对齐旧版**：13 类字段编辑器按旧版 *-attribute.vue 行序重排——默认值行随类型面板就位（抽为 `DefaultValueEditor` 组件，文本控件同步改绑 `@update:model-value` 预防 B12 同款清空问题）；选项类拆分为 select/radio/checkbox 三个独立模板。删除死属性行：checkbox「允许多选」（checkbox/radio 视图不消费 `multiple`，旧版亦无此行）。未迁移能力（颜色/样式/Token/大小限制/范围选择等）不占位，随对应功能任务补；旧版「排列方式」「显示刻度线」由「排列方向」「刻度标记」近似承接 | 尾部公共开关（隐藏标签/禁用/静态隐藏）保持段尾位置，对齐旧版「隐藏标签/隐藏组件」在类型编辑器之后的排布。验证不变量：13 类 × 全行序 DOM 断言（含尾部开关）逐类通过 |
| B17 | **面板占位文案与触发时机控件**：「标签提示」placeholder「悬停标签时显示的提示文字」；「默认值」各控件统一「留空则无初始值」（传达清空即删除的 B12 语义；input-tag 为「回车添加标签，留空则无初始值」）。「校验触发时机」由复选框组改为旧版同款多选下拉（`multiple` + 关闭搜索），选项维持协议的 change/blur 两种。数字行（最大长度/行数/最小值/最大值/小数位/步长/最多标签数/星星总数/数量上限）占位文案统一表述「留空时的真实行为」——有组件缺省的写缺省值（行数 2/5、slider 0–100/步长 1、星星 5、数字步长 1，源自 Arco props 默认值与视图缺省），无界的写「留空则不限制」 | 旧版有 input/focus/blur/change 四种是因其直通 Arco `validate-trigger` DOM 事件；本架构校验由核心执行（A2），「输入≈值变化」合并、「聚焦」无校验语义，故协议只保留 change/blur，迁移器 `mapTrigger` 过滤不支持的值。已知的遗留：渲染侧按 blur 触发校验的执行链未接（setValue 仅做已有问题现场消除），随运行时完善任务跟进 |
| B18 | **占位文案全覆盖**：B13「提示 = 画布可见预设值」扩展为全覆盖原则——①行为类：前缀/后缀文字、提示文案「留空则不显示」，单位后缀「如 元，留空则不显示」；②预设类：展示节点文字行提示 = 画布回落预设（按钮/文本/分割线，与 views 的 `label ??` 兜底一致）；③格式类：字段标识「字母、数字、下划线与连字符」（对齐 id 校验规则）。**不变量**：面板中不存在无 placeholder 的非只读文本输入（DOM 清点为空，纳入人工复测清单） | 全覆盖来自评审多轮补漏（默认值→数字行→前缀/后缀→字段标识），固化为清点断言后不再逐个提醒 |

验证：`pnpm build` / `pnpm typecheck` 全绿；playwright-core Edge 无头：标签输入实时同步画布、清空后画布回落类型名、隐藏标签开→关全同步、select/input-number 提示断言、按钮文字清空回落预设「按钮」。
