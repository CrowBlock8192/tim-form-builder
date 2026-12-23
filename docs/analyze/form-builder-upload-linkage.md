# FormBuilder 上传与联动审计

> 状态：静态审计，2026-12-23。所有"现状"均来自源码阅读，**未经运行验证**；验证状态列全部为"待运行验证"，由步骤 06 的自动化用例与业务联调补齐。
> 路径简写：`HOST/` = `E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui`，`FB/` = `HOST/src/components/FormBuilder`。
> 归属列：**上传任务** = 步骤 02 已确认的独立上传实施任务；**联动任务** = 独立联动执行器任务；**核心** = 首发核心包范围；**宿主** = 业务应用接入改造。

## 1. 上传现状

### 1.1 组件与配置

文件：`FB/components/widget-renderer/field-widgets/upload-widget.vue`（214 行），注册名 `upload-widget`（`defineOptions`，第 50 行）。值绑定：`useModelValue(uid)` → `v-model:file-list`，因此 **`formModel[uid]` 保存的是 Arco `UploadFileItem[]`**（含 `file` 原始对象、`response`、`status`、`percent`），而非可序列化的业务值。

| 配置键 | 默认值（`widget.config.js`） | 运行时用途（行号） | 属性面板可编辑 | 备注 |
|---|---|---|---|---|
| `widgetType` | `'picture'` | `list-type`：picture → `picture-card`，否则 `text`（:9） | 是 | 死代码：`#upload-button` 插槽整段注释（:21-34） |
| `dataSourceType` | `'site'` | `site` → 宿主 `fileUploadApi`；否则走远程直传（:162-182） | 是 | — |
| `requestMethod` | `'default'` | 选 `requestMethodsOptions` 中的方法（:163） | 是 | 目前仅 `default` 一项有效 |
| `actionPrefix` | `'HTTP'` | 拼接远程地址 `${prefix.toLowerCase()}://${action}`（:174） | 是 | — |
| `action` | — | `a-upload :action`（:7），远程模式作为路径 | 是 | — |
| `customHeaders` | `false` | true 时把 a-upload 传入的 `headers` 合并进请求头（:159） | 是 | `headers` 为 JSON 字符串，`JSON.parse` 失败即抛错（:79） |
| `customData` | `false` | true 时把 `data` 逐键追加到 FormData（:139-145） | 是 | `data` 为 JSON 字符串（:83） |
| `hasToken` | — | 为真时 `headerOptions.Authorization = getToken()`（:161, :165） | **否**（面板字段为 `customToken`，与运行时不一致，死配置） | token 来源 sessionStorage |
| `autoDelete` | — | 删除时若 `file.response?.url` 为真则 `axios.delete('/api/delete')`（:115-120） | **否** | 固定接口路径 |
| `draggable` | — | `a-upload :draggable`（:5） | **否** | — |
| `withCookie` | — | `:with-credentials`（:14） | **否** | — |
| `limit` | — | `:multiple = !!limit && limit > 0`，`:limit`（:11-12） | 是 | `limit` 未定义时为单选 |
| `accept` | — | 数组转逗号串（:87-89） | 是（`uploadFileTypes` 勾选） | `uploadFileTypes` 中 `'docx'` 对应 `.xlsx`（`constants.js`） |
| `name` | — | 上传字段名（:13） | 是 | 缺省 `'file'` |
| `tip` | — | 下方提示（:36） | 是 | — |
| `rules` | `'{}'` | **未使用**（无 v-model，面板"文件大小限制"无绑定） | 否 | 死配置 |
| `disabled` | — | `a-upload :disabled` + `show-remove-button = disabled ?? false`（:8, :19） | 是 | 表单级 `disabled` 经 Arco 级联同样生效 |

### 1.2 运行时流程

```
用户选择文件
  → a-upload 调用 customRequest(options)
    → emit('upload-status', 'loading')                           (:156)
    → dataSourceType === 'site'
        ? fileUploadApi(formData, { headers, controller, onUploadProgress })   (:166-170)
        : axios({ url: `${prefix}://${action}`, data: formData, controller, onUploadProgress })  (:172-181)
    → 成功：onSuccess(res.data.data || ''); emit('upload-status', 'complated')  (:183-186)
    → 失败：onError(error); Message.error(response.data.msg)                      (:187-191)
             ⚠ 不 emit 'upload-status'
删除文件
  → a-upload @remove → handleRemove(file)
    → autoDelete && file.response?.url ? axios.delete('/api/delete', { data:{url}, headers:{Authorization} })
    → Message.success('删除成功') / Message.error('删除失败')
    → ⚠ 无论远端删除是否成功，a-upload 已先从 file-list 移除该文件
配置变化（设计器属性面板编辑任意项）
  → watch(() => props.config) → modelValue.value = []   (:91-102)   清空已选文件
```

### 1.3 宿主接入点

| 项 | 位置 | 说明 |
|---|---|---|
| `fileUploadApi(formData, config)` | `HOST/src/api/common/index.js:11-19` | 先 `...config` 再显式写 `headers: {Authorization, 'Token-Type': ...}`，**调用方 headers 被整体替换**；`controller`、`onUploadProgress` 未透传 → 站内上传**无进度、不可取消** |
| `requestMethodsOptions` | `FB/utils/method.js` | 仅 `[{ label: '默认', value: 'default', method: fileUploadApi }]` |
| `getToken()` | `HOST/src/utils/auth.js:13-15` | sessionStorage |
| `upload-status` 消费 | `HOST/src/views/business/keystone/shared/wechat_approval/components/initiate.vue:29` | `allowSubmit = type === 'loading' ? false : true` → **上传失败后 `allowSubmit` 永远为 false，提交被锁死**（失败不 emit） |
| 值回显 | 同上 `initiate.vue:173-190`、`ExceedDispose/dialog/approval.vue:230-245` | 业务把逗号拼接的 URL 字符串拆成 `[{uid, name, url}]` 写回 `formModel[uid]`；提交时再拼回 URL 字符串。**各页面各写一份，无公共实现** |
| `utils/serialize.js` | 步骤 01 设计文档提及 | **不存在**，序列化全部散落在业务页面 |

### 1.4 缺陷清单

| # | 缺陷 | 影响 | 位置 | 归属 |
|---|---|---|---|---|
| U1 | 值类型为 Arco `UploadFileItem[]`，含不可序列化字段 | 无法直接 JSON 持久化；业务被迫手工转换 | `upload-widget.vue:4` | 上传任务（改为 `UploadedFile[]`） |
| U2 | 失败不发出 `upload-status` | `initiate.vue` 提交按钮锁死 | `:187-191` | 上传任务（状态改为组件内部 + 统一事件） |
| U3 | `controller` 以普通字段传给 `fileUploadApi`/axios | 取消不生效；`abort()` 只 abort 无人监听的 signal | `:166-170, :172-181` | 上传任务（`UploadContext.signal`） |
| U4 | `fileUploadApi` 覆盖调用方 headers | `customHeaders` / `hasToken` 配置无效 | `HOST/src/api/common/index.js` | 宿主 |
| U5 | 删除远端失败仍从列表移除 | 服务器残留文件 / 前端与后端不一致 | `:112-128` | 上传任务（失败保留原值并提示） |
| U6 | 编辑配置即清空文件 | 仅影响设计器；但说明值与配置耦合 | `:91-102` | 核心（受控 Schema 下删除该 watch） |
| U7 | 无重试 | 失败后只能重新选择 | — | 上传任务 |
| U8 | 无进度 UI | `onUploadProgress` 在 site 路径未透传 | `fileUploadApi` | 宿主 + 上传任务 |
| U9 | `rules` / 文件大小限制未实现 | 无法限制大小与数量以外的类型 | `widget.config.js`、`attribute-panel` | 上传任务 |
| U10 | `accept` 映射错误 `'docx' → '.xlsx'` | 用户选 docx 实际只允许 xlsx | `constants.js uploadFileTypes` | 核心（迁移时修正，需兼容旧 Schema 已存的 `accept`） |
| U11 | 远程直传 `crossDomain`/`withCredentials` 混用 | 跨域 cookie 不会发送 | `:177-178` | 上传任务（远程模式首发是否支持待 D3） |
| U12 | 多文件并发无限制 | `limit` 控制数量不控制并发 | — | 上传任务（待确认） |

## 2. 联动现状

| 项 | 位置 | 现状 | 结论 |
|---|---|---|---|
| `dataSourcesConfig.remote[]` | 旧 Schema 顶层 | 设计器**无编辑入口**；运行时 `useRemoteData` 请求后 `options.value = res.value` 赋的是 Ref 而非数组 | **未实现** |
| `dataSourcesConfig.variable{}` | 旧 Schema 顶层 | 无编辑入口、无运行时读取 | **未实现** |
| `widgetActionConfig[]` | 旧 Schema 顶层 | 无编辑入口、无运行时读取 | **未实现** |
| `config.actions{}` | select / radio / checkbox / cascader / date-picker 默认配置 | 无编辑入口、无运行时读取 | **未实现** |
| `config.dataSourceType: 'json'` | `hooks/data-source.js` | `eval(staticData)` | 有实现但**不安全**，改为 `JSON.parse` |
| `config.dataSourceType: 'remote'` | `hooks/data-source.js` | 请求链不完整 | **未实现** |
| `hideComponent` | `widget-renderer/index.vue` | 渲染器未判断 | **未实现**（静态隐藏都没有） |
| 字段级 `disabled` 联动 | — | 仅 `config.disabled` 静态值 | **未实现** |
| 规则联动（必填随其它字段变化） | — | — | **未实现** |
| 级联清值（省→市） | — | — | **未实现** |

**结论**：旧版不存在任何可运行的联动；`reactions` 在新协议中为全新能力，无兼容负担，但有**数据探测**需求——迁移时若发现 `widgetActionConfig` / `actions` / `remote` 非空，必须报告 `SchemaIssue` 而非静默丢弃。

## 3. 首发场景表

### 3.1 上传（独立任务，首发验收范围）

| # | 场景 | 现状 | 目标（步骤 02 §4.6） | 差距 | 验证状态 | 归属 |
|---|---|---|---|---|---|---|
| UP1 | 上传成功 | 站内路径可用；`onSuccess(res.data.data)` 把整个 `data` 当 url | `FormServices.upload(file, ctx) → UploadedFile{name,url,id?}` | 注入化；返回值映射归宿主 | 待运行验证 + **缺真实响应样例** | 上传任务 |
| UP2 | 上传失败 | `onError` + `Message.error`，不 emit 状态 | 文件项标记 error，可重试或移除；表单可继续提交 | 重试、状态一致性 | 待运行验证 | 上传任务 |
| UP3 | 取消 | `abort()` 调用 `controller.abort()`，但 signal 未传入请求 | `UploadContext.signal` 贯穿到宿主请求；取消后移除文件项 | 宿主需接收 signal | 待运行验证 | 上传任务 + 宿主 |
| UP4 | 删除（远端） | 固定 `DELETE /api/delete`，失败仍移除 | `FormServices.removeFile(file, ctx)`；失败保留原值并提示 | 注入化；失败回滚 | 待运行验证 | 上传任务 |
| UP5 | 已有文件回显 | 业务页面手工把 URL 串转 `UploadFileItem[]` | 值即 `UploadedFile[]`，直接回显 | 值格式统一；迁移旧数据需转换 | **缺含上传值的业务数据样例** | 上传任务 + 宿主 |
| UP6 | 多文件 | `limit` 控制数量；逐个调用 `customRequest` | 同现状 + 并发策略明确 | 并发限制待确认 | 待运行验证 | 上传任务 |
| UP7 | 上传中禁止提交 | `upload-status` 事件 + 业务 `allowSubmit`；失败后锁死 | 渲染器内部状态 `uploading`；`validate()`/提交拦截由包统一提供 | 去掉对业务事件的依赖 | 待运行验证 | 上传任务 + 核心 |
| UP8 | 缺少服务 | 无提示，直接报 `getToken` 等 | 明确提示"未配置上传服务"（`SchemaIssue`/控制台） | 新增 | — | 核心 |
| UP9 | 进度 | site 路径无进度 | `onProgress(percent)` 由宿主回调 | 宿主改造 | 待运行验证 | 宿主 |
| UP10 | 类型/大小限制 | `accept` 可用；`rules` 未实现 | 节点配置校验 + 失败提示 | 新增 | — | 上传任务 |

### 3.2 联动（独立任务；本版仅预留协议与配置检查）

| # | 场景（步骤 02 §4.5.1） | 现状 | 本版交付 | 后续交付 | 归属 |
|---|---|---|---|---|---|
| L1 | 地区选择城市：地区变化清空城市并刷新选项 | 未实现 | `reactions`/`providerId` 协议、Schema 原样读写、配置检查（目标存在性、循环） | 执行器 + 过期响应丢弃 | 联动任务 |
| L2 | 发票类型控制抬头：企业 → 显示并必填税号 | 未实现（`hideComponent` 未生效） | 静态 `visible` 字段与"隐藏不渲染、不校验、保留值"规则 | 条件显隐 | 核心（静态）+ 联动任务 |
| L3 | 申请类型控制编辑：禁用指定字段 | 未实现 | 字段级 `disabled` 静态值 | 条件禁用，撤销后恢复基础状态 | 核心（静态）+ 联动任务 |
| L4 | 数量×单价 → 金额 | 未实现 | 协议预留 `setValue`；**计算表达式待独立设计** | 赋值动作、精度与手动编辑优先级 | 联动任务（需业务定义） |
| L5 | 多级选项联动：部门→人员→岗位 | 未实现 | `providerId` + `params` 常量；动态参数映射待补 | 顺序清理、失败提示 | 联动任务 |
| L6 | 多条件显隐 | 未实现 | `Condition` 组合（`all`/`any`） | 执行器 | 联动任务 |
| L7 | 循环依赖 | 未实现 | 设计器检测循环并阻止保存 | 运行时最大传播次数 | 核心（设计时）+ 联动任务 |
| — | 字段变更触发显隐/禁用/选项刷新/值清理/异步乱序（步骤 01 设计 §3.4） | 均未实现 | 同上 | 同上 | 联动任务 |

## 4. 任务归属汇总

| 任务 | 范围 | 首发必需 | 阻塞项 |
|---|---|---|---|
| **核心**（步骤 03-06） | 值类型定义、`visible`/`disabled` 静态语义、缺服务提示、Schema 中 `reactions` 原样读写与配置检查、旧 Schema 中联动字段的 `SchemaIssue` 报告、`accept` 映射修正 | 是 | 无 |
| **上传任务**（独立） | `FormServices.upload/removeFile`、`UploadedFile[]` 值、状态机（loading/error/done）、重试、取消、进度、删除失败回滚、提交拦截 | 是（步骤 01 §11.1 确认） | **真实上传响应样例**、**含上传值的业务提交样例** |
| **联动任务**（独立） | 执行器、提供器调用、取消与序号、失效值清理、动态参数映射 | 否（由独立任务发布范围决定） | **业务联动场景样例**（任何含 `actions`/`remote`/`widgetActionConfig` 非空的 Schema） |
| **宿主** | `fileUploadApi` 改为接收 `signal`/`onProgress` 且不覆盖 headers；各页面删除手工序列化，改用包导出的 `serializeFormValue`；`initiate.vue` 去掉 `upload-status` 依赖 | 是 | 无 |

## 5. 缺失样例（阻塞项）

| 样例 | 用途 | 当前状态 | 阻塞 |
|---|---|---|---|
| 真实上传响应（脱敏） | 确定 `res.data.data` 的实际结构（是 url 字符串还是对象？多文件是否数组？） | **缺失**；现有 3 份样例中上传配置均为默认占位 | UP1、UP5 |
| 含上传值的业务提交数据 | 确定 URL 串 ↔ `UploadedFile[]` 的双向转换规则 | **缺失** | UP5、序列化 |
| 任何使用 `remote` / `variable` / `widgetActionConfig` / `actions` 的线上 Schema | 判断是否存在需迁移的联动配置 | **缺失**；3 份样例中均为空 | 联动迁移策略 |
| 业务联动需求描述（字段、触发、目标、顺序） | 步骤 02 §4.5.1 场景的实例化 | 设计师给出的 7 个场景为通用描述，无业务字段 | 联动任务验收 |

## 6. 交步骤 02 的协议问题

| # | 问题 | 建议 |
|---|---|---|
| Q1 | `UploadedFile` 是否需要 `status`/`percent` 以外的运行时字段（如 `error` 消息）用于渲染 | 运行时状态不入 Schema，但需定义组件内部 `UploadItem` 结构 |
| Q2 | 旧值 `UploadFileItem[]` 迁移：`response.data` 结构未知时的兜底 | 迁移器输出 `SchemaIssue`，宿主提供 `mapLegacyUploadValue` 钩子 |
| Q3 | 远程直传（`dataSourceType: 'remote'`）首发是否支持 | 建议首发仅 `FormServices.upload`，由宿主内部决定直传还是站内 |
| Q4 | `upload-status` 事件是否保留 | 建议改为 `onUploadStateChange({ fieldId, state })` 或仅暴露 `uploading: boolean` 的 `validate` 拦截 |
| Q5 | 旧 Schema 中 `actions` / `widgetActionConfig` 非空时迁移策略 | 报告 `SchemaIssue`，不静默丢弃，不尝试转换 |
| Q6 | `setValue` 计算表达式形式 | 独立设计；本版 `ReactionAction.setValue` 仅常量 |
