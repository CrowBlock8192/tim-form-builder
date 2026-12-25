# 上传运行时设计（独立任务）

> 状态：方案已选定（2026-12-25）。契约依据 `docs/analyze/form-builder-api-contract.md` §5；行为修复依据 `docs/analyze/form-builder-upload-linkage.md` 缺陷清单 U1/U2/U3/U5/U7/U8。

## 意图

为 `upload` 字段实现真实上传运行时，替换 `packages/vue-arco/src/views/fields/upload-view.vue` 占位。值语义从旧版的 Arco `UploadFileItem[]`（不可序列化，U1）改为契约的 `UploadedFile[]`（仅 done 文件），上传任务状态只存在于渲染器内部。

## 目标 / 非目标

- **目标**：选择→上传→进度→完成/失败/重试/取消；删除先调 `removeFile` 成功才移除（U5）；并发排队（默认 3）；卸载 abort 全部进行中（U3）；回显（`UploadedFile[]` 直读，旧值经 `mapLegacyUploadValue` 转换）；`validate()` 对 uploading/error 字段报 `upload.inProgress` / `upload.failed`；accept 选择时过滤、`maxSizeMb` 超限标 error 不调 upload（U9）；设计/生产双态可用。
- **非目标**：远程直传（迁移器已告警，宿主经 `services.upload` 自行实现）；上传进度条动画细节对齐旧版；断点续传；旧版 `autoDelete` 固定接口（由宿主 `removeFile` 决定）；Element/React 适配器（本任务只交付 vue-arco 视图与可复用运行时）。

## 方案取舍

- **A：a-upload 驱动（薄封装）** —— `custom-request` 调服务、file-list 与 `UploadItem[]` 双状态源映射。省 UI 代码，但契约语义（先删后移、重试、排队）需绕过 a-upload 内建行为，remove 时序正是旧版 U5 的根源。
- **B：a-upload 仅做选择器 + 自绘列表（已选定）** —— a-upload 只承载选文件（accept/limit/draggable/multiple），列表/进度/重试/删除按 `UploadItem[]` 自绘。单一状态源，全部契约行为显式化，happy-dom 测试直接驱动。代价：列表 UI 自绘（picture-card 网格 + 进度）。

## 已定设计

1. **分层**：状态机为 `packages/vue` 组合式函数 `useUploadField`（框架无关，未来 Element 适配器复用）；视图仅在 `packages/vue-arco`。
2. **状态源**：每字段内部 `UploadItem[]`；`FormValues[id]` 经 `setValue(id, doneOnly, 'upload')` 同步。`retry()` 重入队列；`abort()` 由 `AbortController` 承载。
3. **并发**：同字段并发上限默认 3，`props.maxConcurrent` 可调；超限排队 FIFO。
4. **maxSizeMb**：新增数字 prop——schema 校验（validate.ts 数字枚举）、面板「大小限制」行、视图超限标 `error`（不调 upload）。
5. **删除失败**：文件保留在列表与值中，条目级提示 `upload.removeFailed`（新增 `ValidationCode.UploadRemoveFailed`），不阻塞提交。
6. **设计态**：画布无 `services.upload` 时显示禁用选择器（可见不可用）；配置错误告警仅生产渲染态。
7. **回显**：值已为 `UploadedFile[]` 直读；形状不符且宿主提供 `mapLegacyUploadValue` 时挂载转换写回（`reason: 'init'`，每字段一次）。
8. **渲染器集成**：上传运行时向渲染器登记字段状态摘要（uploading/error 字段集合），`validate()` 据此产出 `upload.inProgress` / `upload.failed`；服务缺失拦截维持现状。

## 留给实现者

- 自绘列表的具体 DOM/样式（picture-card 网格、text 列表、进度条），观感向旧版对齐；样式作用域限定在上传视图类名下。
- `useUploadField` 的精确签名与渲染器登记接口（沿用/扩展 `markUploading` 皆可，以最小改动为准）。
- 06 设计文档 §4.1 的用例矩阵：成功、失败、取消、多文件、删除失败、回显、提交拦截（模拟服务隔离网络）。
