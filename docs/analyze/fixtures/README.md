# 审计样例（fixtures）

> 来源与用途说明。所有样例均为旧格式 Schema（无 `schemaVersion`，根节点为 `dataSourcesConfig / formConfig / widgetActionConfig / widgetsConfig`），供步骤 02 迁移器与步骤 06 测试使用。

## 已有样例

| 文件 | 来源 | 覆盖内容 | 备注 |
|---|---|---|---|
| `legacy-flat-14-fields.json` | 用户在 `docs/prompt/需求与源码审计详细设计的回复.txt` 提供（"普通"） | 14 个平铺节点：input、textarea、input-number、input-tag、divider、select、radio、date-picker、slider、checkbox、cascader、rate、switch、upload | 由设计器默认模板拖出，**无业务 label/required/rules**；divider 的 config 已被组件 `onMounted` 注入 4 个键（见能力矩阵 D3） |
| `legacy-grid-2col.json` | 同上（"栅格"） | 1 个 grid（2 列，每列 1 个字段）+ 1 个平铺 input | 仅一层嵌套；每列 `widgets` 仅 1 项 |
| `legacy-tab-2pane.json` | 同上（"标签页"） | 1 个 tab（2 个 pane：3 个字段 / 1 个字段）+ 1 个平铺 input | 仅一层嵌套；pane 名称为默认 `Tab 1 / Tab 2` |
| `designer-default-nodes.json` | 由源码推导：`FB/components/widgets-panel/widget.config.js` + `HOST/src/views/business/keystone/cfg_center/proc_form/dialog/edit.vue:78-91` | 设计器控件面板全部 18 种类型的默认节点模板、空 Schema 默认值 | **非线上数据**，用于迁移器默认值对照；`icon` 字段为死数据（面板未使用） |

三份用户样例的 `formConfig` 均含 `autoLabel: true`，与 `FB/utils/index.js:defaultSchema`（无 `autoLabel`）不同，实际以业务页面 `generateSchema()` 为准。

## 缺失样例（阻塞项）

以下样例尚未取得，对应验收项标记为阻塞，步骤 02 的迁移覆盖范围须以这些样例验证：

| 缺失项 | 影响的验证 | 阻塞级别 |
|---|---|---|
| 真实业务脱敏 Schema（含 label、required、`rules` 字符串、`hideComponent`、`trigger`） | 规则字符串解析、`hideComponent → hidden` 映射、必填语义 | 阻塞 |
| 两层及以上嵌套（grid 内 tab、tab 内 grid） | 迁移器递归转换、ID 唯一性 | 阻塞（静态审计发现嵌套布局在设计器中本身不可用，见能力矩阵 §5.3） |
| 联动配置实例（`config.actions` 非空、`dataSourcesConfig.remote`、`widgetActionConfig` 非空） | 旧联动配置迁移与"禁止执行"策略 | 阻塞 |
| 真实上传接口响应（`/common/upload` 成功/失败体）与删除接口响应 | 上传值契约 `UploadedFile` 映射、失败提示 | 阻塞（上传独立任务） |
| 存量 `formContext` 值样例（业务提交格式 `[{key,value,label,option}]`） | 业务适配层转换、上传值回显 | 待补 |
| 多选 select / checkbox / cascader / range 模式日期的已保存值 | 值类型矩阵（数组、`[Date, Date]`） | 待补 |

## 值格式备注

- 运行时填写值以 `uid` 为键存放在 `formModel`；上传字段运行时为 Arco `fileList`（`UploadFileItem[]`），持久化时由业务转为逗号分隔 URL 字符串（见 `docs/dev/reference/form-builder-upload-linkage.md` §1.3）。
- 日期字段运行时为 `Date` 对象（范围模式为 `[Date, Date]`），组件未设置 `value-format`。
- 业务提交格式由宿主页面自行组装，组件内不存在序列化函数（见能力矩阵 §3.4）。
