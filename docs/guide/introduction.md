# 简介

TIM FormBuilder 是一套设计器与渲染器一体的 Vue 3 表单方案，默认视图基于 Arco Design。

## 是什么

表单的使用分两端：**设计端**用 `FormDesigner` 拖拽搭建表单，产出一份 JSON Schema；**消费端**用 `FormRenderer` 加载同一份 Schema，完成渲染、数据回显、校验与提交取值。两端通过版本化的 Schema 协议解耦——设计器存下来的表单，任何接入渲染器的页面都能还原。

## 能做什么

- **拖拽设计**：组件面板 → 画布 → 属性面板三栏式设计体验，支持撤销重做、Schema 导入导出。
- **声明式渲染**：一份 Schema 驱动整个表单，字段值受控管理，`validate()` 一键校验。
- **联动反应**：字段间联动（显隐、禁用、赋值等）以 `reactions` 声明在 Schema 里，渲染器自动执行。
- **布局容器**：栅格（grid）分栏与标签页（tab）分区，支持任意深度嵌套。
- **数据源**：下拉/单选/多选/级联的选项可静态声明，也可指向注册的数据源 provider。
- **上传**：内置上传字段，上传服务由宿主按契约注入。

## 四包组成

| 包名 | 职责 |
| --- | --- |
| `@tim-form/form-builder-core` | 协议与核心行为：Schema、校验、迁移、注册表（无 UI 依赖） |
| `@tim-form/form-builder-vue` | Vue 3 集成层：设计器/渲染器运行时与受控事件 |
| `@tim-form/form-builder-vue-arco` | Arco Design 视图与默认组合 |
| `@tim-form/form-builder` | 根入口：安装即用的 `FormDesigner` / `FormRenderer` 与公共类型 |

四包以 fixed 组合同版本发布，通常只需要安装根入口包。

## 适用场景

- 低代码平台的表单搭建模块
- 业务系统中的动态表单（结构存库、按配置渲染）
- 配置化问卷、工单、审批表单
- 旧表单系统的 Schema 化迁移（内置旧版结构迁移能力）
