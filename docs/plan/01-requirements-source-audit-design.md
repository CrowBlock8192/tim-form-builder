# 步骤 01 需求与源码审计详细设计

> 状态：已收到步骤 01 回复，待补齐审计样例与验证。依据 `E:\Npm Public\tim-form-builder\docs\plan\00-migration-outline.md` 和 `E:\Npm Public\tim-form-builder\docs\plan\form-builder-npm-requirements.md`。本阶段交付审计基线和迁移输入。

## 1. 目标与范围

核实现有 FormBuilder 的能力、依赖、数据行为与业务耦合，形成可用于步骤 02 公共协议设计的基线。首发限定 Vue 3 + Arco Design，包含上传和复杂联动；Vue 2 不支持。源码最终归属 `E:\Npm Public\tim-form-builder`，业务应用通过 npm 引入。Element 系列 UI 和 React + Ant Design 后续适配。

本步骤包含静态审查、样例收集方案、支持矩阵及风险记录。业务代码迁移、依赖安装、构建、发布和公共协议定稿均安排在后续步骤。

## 2. 前置条件

- 可读取 `E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui\src\components\FormBuilder` 及宿主项目依赖声明。
- 可取得脱敏的线上 Schema、上传返回结构、联动业务场景和业务应用构建配置。当前已确认存在存量 Schema，样例仍需收集。
- 包名为 `@tim-form/form-builder`，旧 Schema 兼容一个主版本周期。许可证建议 MIT，仓库地址与发布维护者待发布准备时落实。

## 3. 现状分析

以下为本次静态阅读所得。交互运行效果和线上数据仍需验证。

| 范围 | 源码依据 | 现状与迁移影响 |
|---|---|---|
| 设计器 | `FormDesign.vue`、`components/design-panel/`、`components/attribute-panel/` | 控件、画布、属性面板组合；使用 Vue provide/inject 共享状态。画布依赖 Arco、拖放组件和宿主样式。 |
| 字段 | `components/widgets-panel/widget.config.js`、`components/widget-renderer/field-widgets/` | 有输入、数字、标签、选择、单选、多选、开关、评分、滑块、日期、级联、上传、按钮、文本和分割线；栅格和标签页支持嵌套。各字段的属性面板与渲染映射需逐项核对。 |
| 数据流 | `FormRender.vue`、`hooks/context.js`、`hooks/widgets.js` | 用 uid 关联字段值；填写时原地写入 formModel，复制布局时递归重生成 uid。默认值在挂载时填充空位。目标公共 Schema 更新采用受控模式，填写值策略留到步骤 02 定义。 |
| 校验 | `components/widget-renderer/index.vue` | Arco form-item 接收规则；支持 JSON 字符串或数组，过滤非法类型，自动补 required。隐藏字段不注册校验。校验失败的返回约定需在适配时保持或明确迁移。 |
| 上传 | `components/widget-renderer/field-widgets/upload-widget.vue`、`utils/method.js` | 依赖宿主 `getToken`、`fileUploadApi`、axios 和固定删除接口；处理进度、成功、失败与中止。应注入上传/删除服务，避免在 Schema 存储凭证。需核对失败重试、取消和并发状态。 |
| 数据源与联动 | `hooks/data-source.js`、`utils/constants.js`、`components/widgets-panel/widget.config.js` | 静态和 JSON 数据源有实现，remote/variable 尚有 TODO；`widgetActionConfig`、`dataSourcesConfig` 和部分字段 actions 已预留。复杂联动完整执行链尚未确认，首发需以业务场景补齐。 |
| 序列化 | `utils/serialize.js` | 展开 grid/tab，按 uid 筛选值并附带标签和选项，上传值转为 name/url；需区分公共值与业务提交格式。 |
| 宿主依赖 | `@/utils`、`@/locale`、`@/api/common`、`@/utils/auth` | UID、剪贴板、国际化和请求服务需替换为包内实现或注入接口；检查全局 `$t`、图标、样式及自动导入。 |
| 构建 | `E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui\package.json` | 声明 Vue `~3.3.13`、Arco `^2.59.0`、Vite `^4.3.9`、vuedraggable `^4.1.0`；这些是宿主声明范围，实际安装版本需核对锁文件。 |

## 4. 方案设计

### 4.1 审计方法

1. 建立字段矩阵，按类型记录配置入口、渲染组件、默认值、值类型、校验、禁用/隐藏、嵌套、依赖和已知问题。逐项对照控件注册、属性面板与渲染映射。
2. 建立依赖矩阵，记录来源、用途、是否公开依赖、目标处理方式和验证责任。检查别名、全局组件、图标、样式变量、国际化及构建插件。
3. 收集脱敏 Schema，覆盖普通字段、嵌套栅格/标签、上传、联动和历史规则。记录来源版本、预期值和渲染结果，保留原始样例用于后续迁移验证。
4. 对上传及联动建立场景表。上传覆盖成功、失败、取消、删除、已有文件回显与多文件；联动覆盖字段变更触发显隐、禁用、选项刷新、值清理和异步响应乱序。逐项区分现有行为与新增需求。
5. 与业务构建配置对照，记录 Vue/Arco 版本、浏览器要求、ESM 消费方式和 Node 工具版本。以现代浏览器近两年版本、当前 Node LTS 为建议范围，核对后定稿。

### 4.2 输出结构

计划将审计结果保存至 `E:\Npm Public\tim-form-builder\docs\analyze\`，包括 `form-builder-capability-matrix.md`、`form-builder-dependency-audit.md`、`form-builder-upload-linkage.md` 和 `form-builder-compatibility.md`。脱敏样例建议放入同目录的 `fixtures` 子目录。以上为实施步骤 01 时的计划产出。

### 4.3 决策记录

每条能力标记为保留、改造、待确认或延期，写明源码位置、原因和后续步骤。上传与复杂联动可以拆成独立任务，并在首发验收前完成。UI 专有配置标明适配器归属。审计发现的协议问题交给步骤 02 定义。

## 5. 文件变更清单

| 路径 | 计划动作 |
|---|---|
| `E:\Npm Public\tim-form-builder\docs\analyze\form-builder-capability-matrix.md` | 新增字段与布局能力矩阵 |
| `E:\Npm Public\tim-form-builder\docs\analyze\form-builder-dependency-audit.md` | 新增依赖与业务耦合清单 |
| `E:\Npm Public\tim-form-builder\docs\analyze\form-builder-upload-linkage.md` | 新增上传和联动场景及差距清单 |
| `E:\Npm Public\tim-form-builder\docs\analyze\form-builder-compatibility.md` | 新增版本与环境基线 |
| `E:\Npm Public\tim-form-builder\docs\analyze\fixtures` | 收集脱敏 Schema 样例 |

## 6. 接口与类型变更

本步骤不修改公共接口。记录现有 `schema`、`formModel`、`disabled`、`upload-status`、`getSchema`、`validate` 和 `getValue` 的输入输出与边界，供步骤 02 定义受控事件、值更新和服务注入契约。

## 7. 迁移步骤

1. 按源码目录建立能力清单并标注证据。
2. 收集业务调用、脱敏 Schema、上传和联动场景。
3. 核对宿主依赖与版本，整理首发差距和适配边界。
4. 审阅基线，记录未决事项及责任人，交给步骤 02。

## 8. 测试计划

本阶段制定验证用例。后续实现需覆盖默认值不覆盖已有值、隐藏与禁用、嵌套 uid、规则解析、上传生命周期、联动循环和异步竞态、旧 Schema 迁移与序列化。审计阶段记录现有行为的证据与无法静态确认的项目，供后续自动化测试使用。

## 9. 验收标准

- 所有内置字段和布局均有配置、渲染、数据行为及依赖记录。
- 上传和复杂联动均有首发场景清单、现状差距及任务归属。
- 至少覆盖普通、嵌套、上传、联动和历史规则的脱敏样例；缺失样例明确标记阻塞项。
- 版本矩阵区分声明版本、锁定版本与待验证版本，标明 ESM 和浏览器基线。
- 每个业务耦合点有处理建议，步骤 02 所需决策可追溯。

## 10. 风险与回滚

线上样例可能包含个人信息、地址或凭证，收集前须脱敏。联动配置存在不代表运行链已完整实现，须结合业务场景核实。源码审计发现的行为需经运行验证才能承诺兼容。本阶段仅产生文档和脱敏样例，错误记录可通过版本控制修订。

## 11. 回复与审计结论

### 11.1 存量 Schema 与上传

已收到 `E:\Npm Public\tim-form-builder\docs\prompt\需求与源码审计详细设计的回复.txt` 中的 JSON 样例。它包含 14 个平铺字段，覆盖输入、选择、日期、级联、展示和上传，上传配置为默认占位。可作为旧格式迁移的基础样例。样例未覆盖 grid/tab 嵌套、实际上传响应和复杂联动，后续需补充对应业务样例或记录为待验证项。

上传后续作为独立任务处理，仍列入首发验收范围。步骤 01 记录现有上传耦合和待补场景，后续任务负责服务注入、进度、失败、取消、删除和回显。复杂联动也应收集触发条件、目标字段、执行顺序及异步行为。

### 11.2 第二套 UI

已确认选择 Element Plus，面向 Vue 3。后续适配器、包命名和支持矩阵统一使用 Element Plus。首发仍为 Arco Design。

### 11.3 浏览器基线和锁文件

浏览器基线指业务承诺支持的浏览器及最低版本。它决定组件能否使用某些语法、浏览器 API 和 CSS 特性。构建目标只说明编译配置，不能单独证明浏览器实际支持范围。

锁文件记录依赖解析后的具体版本。`E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui\pnpm-lock.yaml` 已存在，锁文件格式为 9.0。可用它核实 Vue、Arco、拖放等依赖的实际锁定版本。`E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui\vite.config.js` 中构建目标为 `es2019`。业务是否有单独的最低浏览器承诺仍需确认。

建议沿用已讨论的 Chrome、Edge、Firefox、Safari 近两年版本作为首发目标。审计时记录具体最低版本，检查宿主构建配置和浏览器 API 使用情况。Node 使用当前 LTS 进行开发和 CI，具体版本通过项目工具配置固定。无需提交锁文件内容到对外发布包。

### 11.4 许可证与发布信息建议

建议采用 MIT，参考 `E:\Npm Public\tunnel-template\packages\core\package.json` 的 MIT 和公开发布配置。发布包建议设置 `publishConfig.access` 为 `public`。本项目仓库地址应填写自身真实地址，发布维护者以实际 npm 账号或组织为准。许可证最终采用与否、仓库地址和维护者信息可在发布准备阶段确认。凭证由维护者安全配置。

### 11.5 待补信息

1. 可提供脱敏的栅格/标签页、联动和实际上传响应样例时，补入审计基线。
2. 若业务有比近两年版本更旧的浏览器要求，请提供最低版本。
3. 确认是否采用 MIT，并在发布准备前补充本项目仓库地址与 npm 发布维护者。

