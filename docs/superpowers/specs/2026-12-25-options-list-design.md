# 选项列表对齐旧版"可选项"交互设计

**日期:** 2026-12-25
**范围:** `packages/vue-arco` 设计器编辑器
**状态:** 方案已确认（A：完整对齐旧版）

## 意图

设计器中 select / radio / checkbox 的"选项列表"编辑对齐旧版 FormBuilder 属性面板的"可选项"块（`FB/components/attribute-panel/widgets/{radio,checkbox,select}-attribute.vue`）：数据源三态切换 + 旧版静态编辑样式 + JSON 编辑 + 接口数据占位 + 默认值联动。

## 目标

- `OptionsList.vue` 顶部加数据源三态切换：静态数据 / JSON数据 / 接口数据（`a-radio-group` 按钮式 `size="small"` 通栏，对齐旧版）。
- `FieldPropsEditor.vue` 三处表单行标签"选项列表"改为"可选项"。
- 静态模式：行内"选项名 / 值"两个 `a-input` + `icon-minus` 危险描边删除钮；底部长条"增加可选值"钮（对齐旧版样式）。
- JSON 模式：复用 `JsonArea` 编辑同一份静态选项数组，提交仍写 `source.kind='static'`（与迁移映射 `mapSource` 一致：json → static）。
- 接口模式：占位文案"远程请求开发中"；不改写 `source`（切回静态/JSON 时原数据保留，对齐旧版 `config.data.static` 常驻行为）。
- 默认值联动：接口模式下 select / radio / checkbox 的默认值由选项下拉退化为普通 `a-input`（对齐旧版）。
- 切换态持久化到 `extensions.dataSourceMode`（`'static' | 'json' | 'remote'`，缺省 `'static'`），重开设计器不丢。
- 三处字段共用同一组件，行为一致（旧版三处本就同一块）。

## 非目标

- 不实现接口数据的运行时或 providerId 选择——provider 注册表由宿主渲染时注入，设计器无可枚举列表（旧版留白同理）。
- 不引入 MonacoEditor（`JsonArea` 足够）。
- 不改渲染器 `useFieldOptions`、schema 协议与迁移规则。

## 方案取舍

- **A（选定）完整对齐**：JSON 可编辑（复用 JsonArea，映射 static），接口占位。
- **B（弃）最小对齐**：JSON/接口均占位——select 旧版 JSON 本可编辑，丢能力。
- **C（弃）接口映射 provider**：设计器侧无可枚举 providerId，编辑无从下手。

## 留给实现者

- `extensions.dataSourceMode` 读写细节与缺省值处理。
- 组件测试：三态切换、静态增删改、JSON 提交与解析失败提示、接口模式默认值退化。
