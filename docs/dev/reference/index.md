# 步骤 01：需求与源码审计产出索引

> 对应 `docs/plan/01-requirements-source-audit-design.md`。日期：2026-12-23。全部为**静态审计**结论，运行验证清单见能力矩阵 §9 与兼容性文档 §8。

## 文件

| 文件 | 内容 |
|---|---|
| `form-builder-capability-matrix.md` | 旧 Schema 结构、数据流基线、18 类控件矩阵、布局、`formConfig`、设计器交互、决策记录、协议问题、运行验证清单 |
| `form-builder-dependency-audit.md` | 9 类运行时耦合 + 3 类编译期耦合、Arco 使用面与表单语义、样式、i18n、调试残留、依赖矩阵、处理建议 |
| `form-builder-upload-linkage.md` | 上传配置与运行时流程、宿主接入点、12 项缺陷、上传/联动首发场景表（现状/目标/差距/验证/归属）、缺失样例、协议问题 |
| `form-builder-compatibility.md` | 版本矩阵（声明/锁定/待验证）、宿主构建链、ESM 结论、浏览器基线、Node/pnpm、运行环境约束、消费验证清单 V1–V6 |
| `docs/analyze/fixtures/README.md` | 样例来源、阻塞项、值格式说明 |
| `docs/analyze/fixtures/legacy-flat-14-fields.json` | 用户样例：14 个平铺字段（含 divider / upload 默认配置） |
| `docs/analyze/fixtures/legacy-grid-2col.json` | 用户样例：2 列栅格 + 1 个顶层字段 |
| `docs/analyze/fixtures/legacy-tab-2pane.json` | 用户样例：2 标签页 + 1 个顶层字段 |
| `docs/analyze/fixtures/designer-default-nodes.json` | 由源码推导的 18 类默认节点模板、`formConfig` 默认值、挂载时注入的配置 |

## 步骤 02 交付物（协议定稿，待审阅）

| 文件 | 内容 |
|---|---|
| `form-builder-schema-spec.md` | 22 个审计问题的决议、节点结构补充、18 类类型注册表（props / 值类型 / 迁移来源）、数据源、校验规则语义、结构问题码与级别、业务确认结果 P1–P4（日期为毫秒时间戳、`accept` 修正、`autoLabel` 取消、`button` 仅展示） |
| `form-builder-api-contract.md` | `FormDesigner` / `FormRenderer` 的 props、emits、handle；`FormServices`；注册表结构；上传运行时契约；旧 API → 新 API 映射；错误约定 |
| `form-builder-migration-spec.md` | `migrateSchema` 流程、顶层/节点/按类型映射表、规则映射、`legacy.*` 问题码、值迁移边界、幂等要求 |
| `docs/analyze/fixtures/migrated/*.migrated.json` | 三份旧样例的预期迁移结果与断言数据（`_expected`） |

## 阻塞项（需用户提供样例）

| # | 样例 | 阻塞范围 |
|---|---|---|
| B1 | 真实上传响应（脱敏） | 上传任务 UP1 / UP5，`UploadedFile` 映射 |
| B2 | 含上传值的业务提交数据 | 上传回显与序列化迁移 |
| B3 | 任何 `remote` / `variable` / `widgetActionConfig` / `actions` 非空的线上 Schema | 联动配置迁移策略（当前 3 份样例均为空） |
| B4 | 业务联动需求（字段、触发、目标、顺序） | 联动任务验收用例 |
| B5 | 移动端 WebView 最低版本承诺 | 渲染器浏览器矩阵 |

## 对步骤 01 / 02 设计文档的修正建议

| 位置 | 原文 | 实际 |
|---|---|---|
| 02 §1（第 20 行）、01 §5 | "`getValue()` 在失败时抛出" | 返回 `undefined`，不抛出 |
| 02 §1（第 20 行） | "挂载时对空位填充默认值" | Arco 默认值不写入 `formModel`，`formModel` 中为 `undefined` |
| 01 §2 表 | `utils/serialize.js` 展开 grid/tab 并序列化 | **该文件不存在**；序列化散落在各业务页面，且仅处理顶层字段 |
| 01 §2 表 | "栅格和标签页支持嵌套" | 渲染器只渲染 `col.widgets[0]`；设计器嵌套分支不可用 |
| 02 §4.5 | "复杂联动完整执行链尚未确认" | 旧版**不存在任何可运行的联动**，仅静态数据源可用 |

## 规则文档与本仓库的差异

| 项 | 规则 | 现状 | 建议 |
|---|---|---|---|
| 规则文件 | `114b4a2` 含 `code-commit-standard.md`、`frontend-page-coding-standard.md`、`project_architecture.md` | 后两个已从仓库移除（提交 `docs(rules): 移除前端页面编码规范与项目架构规范`），仅保留提交规范；审计文档中对两者的引用基于 `114b4a2` 版本 | **请确认删除是否有意**；若有意，步骤 03 需另行确定目录与页面编码规范 |
| 目录结构 | `project_architecture.md`（`114b4a2`）：`apps/web/src` | 步骤 03 规划 `examples/vue-arco/` | 步骤 03 开工前统一 |
| 分支模型 | `code-commit-standard.md`：`master` / `stable` | 默认分支 `main` | 由用户决定改仓库或改规则 |

## 下一步

步骤 02 的三份规范中 P1–P4 已由用户确认（2026-12-23）；下一步以 `form-builder-api-contract.md` §4 的注册表结构和 `docs/plan/03-package-architecture-design.md` 进入步骤 03（包架构与代码分层）。
