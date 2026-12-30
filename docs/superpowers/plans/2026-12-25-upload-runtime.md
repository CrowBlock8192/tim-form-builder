# 上传运行时实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 `upload` 字段实现真实上传运行时：`packages/vue` 状态机组合式函数 + `packages/vue-arco` 自绘列表视图，替换 `upload-view.vue` 占位。

**Architecture:** 单一状态源 `UploadTaskItem[]` 只存于字段视图内部；`FormValues[id]` 仅含 done 的 `UploadedFile[]`（`setValue(id, …, 'upload')`）。a-upload 仅做选择器（`auto-upload=false`），列表/进度/重试/删除自绘。渲染器经绝对计数登记（`markUploadStatus`）感知字段级上传状态，`validate()` 据此产出 `upload.inProgress` / `upload.failed`。

**Tech Stack:** Vue 3.3 组合式 API、Arco Design 2.59（仅选择器与展示组件）、Vitest + happy-dom、@vue/test-utils。

**Spec:** `docs/plan/08-upload-runtime-design.md`（契约：`docs/analyze/form-builder-api-contract.md` §5；缺陷清单：`docs/analyze/form-builder-upload-linkage.md` U1/U2/U3/U5/U7/U8）

## Global Constraints

- 包分层：状态机放 `packages/vue`（禁止 import `@tim-form/form-builder-vue-arco` 或任何 Arco 组件）；视图仅 `packages/vue-arco`。
- 值语义：`FormValues[id]` 始终是 `UploadedFile[]`（仅 done）；`UploadItem[]` 不出现在值或渲染器公共 API 中。
- 并发默认 3（`props.maxConcurrent` 可调，需 > 0）；`props.maxSizeMb` 缺省或 <= 0 = 不限制。
- 删除失败：文件保留在列表与值中，条目级提示，**不**阻塞提交。
- services 层不出现 axios、固定 URL、凭证（契约 §3）。
- TS strict；包 lib 为 ES2020——不得使用 `Array.prototype.at()`；测试环境 happy-dom。
- 提交规范：`<type>(<scope>): <中文 subject ≤72 字，无句号>`。

## Review Focus

1. **中途受控改值 / reset**：上传进行中父组件替换值 → in-flight 条目保留，done 列表对齐新值。→ T4「外部值对齐」测试。
2. **卸载后服务才 resolve**：`stopAll()` abort 后服务仍 resolve → 不得写入值。→ T4「卸载守卫」测试。
3. **maxSizeMb 为 0 或负数**：视为不限制，正常上传。→ T3「maxSizeMb 非正」测试。
4. **选择结果混入非 File 条目**（目录拖入、Arco 包装对象）：过滤跳过，不崩溃。→ T3「非法条目过滤」测试。
5. **宿主未注入 removeFile**：视为无远端删除语义，直接移除并同步值。→ T4「removeFile 缺省」测试。

---

### Task 1: core — 删除失败问题码与上传数字属性校验

**Files:**
- Modify: `packages/core/src/schema/issues.ts`
- Modify: `packages/core/src/schema/validate.ts`
- Test: `packages/core/src/schema/validate.test.ts`

**Interfaces:**
- Produces: `ValidationCode.UploadRemoveFailed === 'upload.removeFailed'`（T3/T4 条目提示用）；schema 对 `upload` 节点 `props.limit / props.maxSizeMb / props.maxConcurrent` 强制为有限数字。

- [ ] **Step 1: 写失败测试** — `validate.test.ts` 追加：

```ts
describe('上传数字属性', () => {
  it('limit/maxSizeMb/maxConcurrent 非数字报 ConfigInvalid', () => {
    const issues = validateSchema(schema([{ kind: 'field', id: 'f', type: 'upload', props: { maxSizeMb: '10', limit: true } }]))
    expect(issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)).toHaveLength(2)
  })
  it('合法数字通过', () => {
    expect(validateSchema(schema([{ kind: 'field', id: 'f', type: 'upload', props: { limit: 3, maxSizeMb: 10, maxConcurrent: 2 } }]))).toEqual([])
  })
})
```

- [ ] **Step 2: 运行确认失败** — `cd packages/core && pnpm vitest run src/schema/validate.test.ts`，预期新增用例 FAIL（数字属性未校验）。
- [ ] **Step 3: 实现** — `issues.ts` 的 `ValidationCode` 增加 `UploadRemoveFailed: 'upload.removeFailed'`；`validate.ts` 增加（仿 `PROP_BOOLEANS`）：

```ts
/** 数字 props：值必须为有限数字。 */
const PROP_NUMBERS: Record<string, readonly string[]> = {
  'upload': ['limit', 'maxSizeMb', 'maxConcurrent'],
}
```

`validateProps` 中按布尔循环同款遍历，检查 `typeof v !== 'number' || !Number.isFinite(v)` 报 `ConfigInvalid`（消息 `${type}.${key} 必须是数字`）。
- [ ] **Step 4: 运行全绿** — `pnpm vitest run`（core 全部），预期 PASS。
- [ ] **Step 5: 提交** — `git commit -m "feature(core): 上传数字属性校验与删除失败问题码"`。

### Task 2: 渲染器 — 上传状态登记与提交拦截

**Files:**
- Modify: `packages/vue/src/renderer/context.ts`
- Modify: `packages/vue/src/renderer/useFormRenderer.ts`
- Modify: `packages/vue/src/designer/useFormDesigner.ts`（canvasContext 桩）
- Test: `packages/vue/src/renderer/useFormRenderer.test.ts`（新建）

**Interfaces:**
- Consumes: Task 1 的 `ValidationCode.UploadInProgress / UploadFailed`（已存在）。
- Produces: `RendererContext` 变更——删除 `markUploading(fieldId, uploading)`，新增：

```ts
/** 上传任务登记：以该字段当前的进行中/失败条目数为准（绝对值，避免增删漂移）。 */
markUploadStatus(fieldId: string, counts: { uploading: number; error: number }): void
/** 有失败条目的字段集合。 */
failedFields: Ref<Set<string>>
```

`uploadingFields` 语义不变（size > 0 ⇔ `uploading-change` 发 true）。

- [ ] **Step 1: 写失败测试** — `useFormRenderer.test.ts`：宿主组件 setup 调 `useFormRenderer(props, emit)`（提供 renderer context），模板渲染一个子组件，子组件 `inject(rendererKey)` 存到模块变量以驱动 `markUploadStatus`。用例（schema 均含 `type: 'upload'` 节点 id `file`，services 提供 `upload`）：

  1. 未登记 → `validate()` valid true
  2. `markUploadStatus('file', { uploading: 1, error: 0 })` → issue `{ fieldId: 'file', code: 'upload.inProgress' }`，valid false，`uploading-change` 发 true
  3. `markUploadStatus('file', { uploading: 0, error: 2 })` → issue code `upload.failed`，`uploading-change` 发 false
  4. `markUploadStatus('file', { uploading: 0, error: 0 })` → 回到 valid
  5. `isUploading()` 在用例 2 为 true、用例 3 为 false

- [ ] **Step 2: 运行确认失败** — `cd packages/vue && pnpm vitest run src/renderer/useFormRenderer.test.ts`，预期 FAIL（markUploadStatus 不存在）。
- [ ] **Step 3: 实现** — `context.ts` 按上述接口改；`useFormRenderer.ts`：内部 `uploadingFields`/`failedFields` 两个 `ref(new Set<string>())`，`markUploadStatus` 绝对值重算两个集合并按 uploading 集合空→非空发 `uploading-change`；`validate()` 的 file 循环改 if/else-if 链：无服务 → `UploadServiceMissing`（现有文案不动）→ uploading → `UploadInProgress`（文案「文件上传中，请稍后再提交」）→ failed → `UploadFailed`（文案「存在上传失败的文件，请重试或删除后再提交」）。`useFormDesigner.ts` canvasContext：`markUploading: () => {}` 换 `markUploadStatus: () => {}`，补 `failedFields: shallowRef(new Set<string>())`。
- [ ] **Step 4: 运行全绿** — `cd .. && cd .. && pnpm test`（全仓），预期 PASS（vue-arco 现有用例不受影响）。
- [ ] **Step 5: 提交** — `git commit -m "feature(vue): 渲染器登记上传状态并拦截进行中与失败提交"`。

### Task 3: useUploadField 基础链 — 入队/并发/进度/完成/值同步

**Files:**
- Create: `packages/vue/src/renderer/useUploadField.ts`
- Modify: `packages/vue/src/index.ts`（导出）
- Test: `packages/vue/src/renderer/useUploadField.test.ts`（新建）

**Interfaces:**
- Consumes: `useFieldValue(id)`（context.ts:43，提供 `values`/`setValue`/`services`）；`UploadItem/UploadContext/UploadedFile`（core services.ts）。
- Produces:

```ts
/** 内部条目：契约 UploadItem + 任务载体；不出渲染器包。 */
export interface UploadTaskItem extends UploadItem {
  raw: File
  uploaded?: UploadedFile
  removeFailed?: boolean
}
export function useUploadField(node: FieldNode): {
  items: Ref<UploadTaskItem[]>
  addFiles(files: unknown[]): void
  removeItem(item: UploadTaskItem): Promise<void>
  abortItem(item: UploadTaskItem): void
  retryItem(item: UploadTaskItem): void
  stopAll(): void
}
```

- [ ] **Step 1: 写失败测试** — 测试宿主：外层组件 setup 手工 `provide(rendererKey, <手工构造的 RendererContext>)`（setValue 为 spy、services.upload 为受控 deferred、`values: reactive({...})`；context 须含 Task 2 后的完整形状——`uploadingFields`/`failedFields`/`markUploadStatus` 可用最简实现），内层子组件 setup 调 `useUploadField(node)` 并把返回值存模块变量。deferred 工厂：

```ts
const deferred = () => { let r!: (f: UploadedFile) => void; const p = new Promise<UploadedFile>((res) => (r = res)); return { p, resolve: r } }
```

用例（node = `{ kind: 'field', id: 'file', type: 'upload' }`）：

  1. **并发默认 3**：5 个 File 入队 → 在飞 3；resolve 1 个 → 第 4 个开始（服务调用计数断言）
  2. **maxConcurrent 调整**：`props: { maxConcurrent: 1 }`、3 个文件 → 任一时刻在飞 ≤ 1
  3. **maxSizeMb 超限**：`props: { maxSizeMb: 1 }`、2MB 文件 → 立即 `status: 'error'`、`error` 含「超过」、服务未调用、setValue 未调用
  4. **maxSizeMb 非正不限制**：`props: { maxSizeMb: 0 }`、任意大小 → 正常入队
  5. **非法条目过滤**：`addFiles([null, 'x', new File(...)])` → 只 1 个条目
  6. **进度**：服务内 `ctx.onProgress(40)` → 对应条目 `percent === 40`
  7. **完成同步**：resolve 返回 `{ name: 'a.png', url: 'https://x/a.png' }` → 条目 done、`setValue('file', [{ name, url }], 'upload')`
  8. **服务 reject**：条目 `status: 'error'`、`error` 为消息、值不含该文件
  9. **已有值回显基础**：context.values 初值 `[UploadedFile]` → items 首条 done、`file` 即该值

- [ ] **Step 2: 运行确认失败** — `cd packages/vue && pnpm vitest run src/renderer/useUploadField.test.ts`，预期 FAIL（模块不存在）。
- [ ] **Step 3: 实现**（队列算法为该任务唯一给定代码）：

```ts
const pump = (): void => {
  let active = items.value.filter((i) => i.status === 'uploading' && started.has(i)).length
  for (const item of items.value) {
    if (active >= concurrent()) return
    if (item.status !== 'uploading' || started.has(item)) continue
    started.add(item)
    active++
    startTask(item)
  }
}
```

`startTask`：`new AbortController()` 存 item 私有 Map（WeakMap<UploadTaskItem, { controller; aborted }>)；`services.upload(item.raw, { fieldId: node.id, signal, onProgress: (p) => { item.percent = p } })`；resolve 且 `!aborted` → `item.uploaded`、`status='done'`、`syncValue()`；reject 且 `!aborted` → `status='error'`、`error = err.message`；finally `pump()` + `markUploadStatus(id, counts())`。`counts()` = `{ uploading: status==='uploading' 且已 start 数, error: status==='error' 数 }`。`syncValue()`：`setValue(id, items.filter(done).map(i => i.uploaded ?? i.file), 'upload')` 并记录 `lastSynced = JSON.stringify(该数组)`（T4 的 watch 守卫用）。`addFiles`：`files.filter((f) => f instanceof File)` → maxSizeMb 检查（`p.maxSizeMb > 0 && f.size > p.maxSizeMb * 1024 * 1024` → error 条目不调服务）→ push uploading 条目 → `pump()`。挂载时从 `values[id]` 建 done 条目（`file: v`）。`index.ts` 导出 `useUploadField`、`type UploadTaskItem`。
- [ ] **Step 4: 运行全绿** — `pnpm vitest run`（vue 包），预期 PASS。
- [ ] **Step 5: 提交** — `git commit -m "feature(vue): 上传字段状态机组合式函数基础链"`。

### Task 4: useUploadField 完整链 — 重试/取消/删除/回显/外部值对齐/卸载

**Files:**
- Modify: `packages/vue/src/renderer/useUploadField.ts`
- Test: `packages/vue/src/renderer/useUploadField.test.ts`（追加）

**Interfaces:**
- Consumes: Task 3 全部；`services.removeFile?`、`services.mapLegacyUploadValue?`。
- Produces: Task 3 签名补全（removeItem/abortItem/retryItem/stopAll 落地）。

- [ ] **Step 1: 写失败测试**（追加用例）：

  1. **重试**：reject 后 `retryItem(item)` → 服务再次调用；第二次 resolve → 条目 done、值更新
  2. **取消**：pending 中 `abortItem(item)` → 条目从 items 移除、值不变；之后服务 resolve → 值仍不变（aborted 守卫）
  3. **删除成功**：done 条目 + `removeFile` resolve → `removeItem` 后条目移除、`setValue` 少一项（reason 'upload'）
  4. **删除失败**：`removeFile` reject → 条目保留、`removeFailed === true`、值不变
  5. **removeFile 缺省**：services 无 removeFile → `removeItem` 直接移除并同步
  6. **legacy 回显**：初值 `[{ uid: 'u1', name: 'a.png', url: 'https://x/a.png' }]`（无 UploadedFile 形状判定用：数组项缺 `url` 为 string 或多余任务字段即判 legacy？判定实现见 Step 3）+ services.mapLegacyUploadValue 返回 `[UploadedFile]` → 挂载后 `setValue(id, converted, 'init')` 一次、条目 done
  7. **外部值对齐**：1 个在飞 + 值 `[A]`；外部把 `values.file` 改为 `[]`（模拟 reset）→ in-flight 条目保留、done 条目清空
  8. **卸载守卫**：pending 中 `stopAll()` → `signal.aborted === true`；随后 resolve → `setValue` 不再被调用

- [ ] **Step 2: 运行确认失败** — 同文件，预期新增用例 FAIL。
- [ ] **Step 3: 实现** — `retryItem`：`status='uploading'`、`error=undefined`、`started.delete(item)`、`pump()`。`abortItem`：controller.abort() + 标记 aborted + 从 items 移除 + `markUploadStatus`。`removeItem`：`services.removeFile` 存在 → `await`（signal 用新建 controller；成功 → 移除 + `syncValue()`；失败 → `item.removeFailed = true`、`item.error` 取 `ValidationCode.UploadRemoveFailed` 对应文案「删除失败，文件已保留」）；不存在 → 直接移除 + `syncValue()`。legacy 判定 `isUploadedFileList(v)`：`Array.isArray(v) && v.every((o) => o && typeof o === 'object' && typeof o.name === 'string' && typeof o.url === 'string' && !('uid' in o))`；初值不符且 `mapLegacyUploadValue` 存在 → `setValue(id, mapLegacyUploadValue(v), 'init')`（仅挂载时一次）。外部值对齐：`watch(() => values[id], (v) => { const s = JSON.stringify(doneList()); if (s === lastSynced.value) return; …以新值重建 done 条目，保留 status !== 'done' 的条目 })`。`stopAll`：全部在飞 controller abort（aborted 标记），视图 `onBeforeUnmount` 调用。
- [ ] **Step 4: 运行全绿** — `pnpm test`（全仓），预期 PASS。
- [ ] **Step 5: 提交** — `git commit -m "feature(vue): 上传重试取消删除回显与外部值对齐"`。

### Task 5: vue-arco 上传视图 — 选择器 + 自绘列表 + 集成

**Files:**
- Modify（重写）: `packages/vue-arco/src/views/fields/upload-view.vue`
- Modify: `packages/vue-arco/src/style.scss`（追加上传列表样式段）
- Modify: `packages/vue-arco/src/views/fields/upload-view.vue`（`defineExpose({ items, addFiles, removeItem, retryItem, abortItem })` 供测试驱动）
- Test: `packages/vue-arco/src/views/fields/upload-view.test.ts`（新建）

**Interfaces:**
- Consumes: Task 4 `useUploadField`；`useFieldValue`；`FieldFormItem`；现有占位视图的服务缺失分支文案。
- Produces: 视图组件（模板结构见 Step 3）。

- [ ] **Step 1: 写失败测试** — 挂载宿主：setup 调 `useFormRenderer`（真实 context + 模拟 services），模板渲染 `UploadView`（`props: { node }`）。模拟服务用 deferred 数组控制时序。用例：

  1. **成功链**：`vm.addFiles([file])` → resolve deferred → 条目 done、渲染出文件名、`wrapper.emitted('update:modelValue')` 末位含 `[UploadedFile]`
  2. **失败链**：deferred reject('服务不可用') → 条目显示错误文案；`handle.validate()` 返回 code `upload.failed`
  3. **取消**：abort 按钮（`.fb-upload-item` 内的移除按钮，uploading 态）点击 → 条目消失
  4. **多文件并发**：6 文件入队（deferred 不 resolve）→ 服务在飞数 === 3
  5. **删除失败**：done 条目点删除、`removeFile` reject → 条目仍在且显示「删除失败」
  6. **提交拦截**：2 文件在飞 → `handle.validate()` 返回 code `upload.inProgress`、valid false
  7. **生产态无服务**：services 空 → `a-alert` 显示「上传服务未注入」（沿用现文案）

- [ ] **Step 2: 运行确认失败** — `cd packages/vue-arco && pnpm vitest run src/views/fields/upload-view.test.ts`，预期 FAIL。
- [ ] **Step 3: 实现** — 视图结构（保留现有 a-alert 缺服务分支）：

```html
<FieldFormItem :node="node">
  <template v-if="runtimeReady">
    <a-upload :disabled="designing || disabled" :multiple="p.multiple === true" :limit="num(p.limit)"
      :accept="acceptStr" :draggable="p.draggable === true" :auto-upload="false"
      @change="onPickerChange">
      <template #upload-button>…picture-card「+」或文本按钮…</template>
    </a-upload>
    <div class="fb-upload-list" :class="`is-${listType}`">
      <div v-for="item in items" :key="…" class="fb-upload-item" :class="`is-${item.status}`">
        名称 / `is-uploading` 时 a-progress（percent）/ `is-error` 时错误文案 + 重试按钮 / 删除按钮（uploading 态为取消）
      </div>
    </div>
    <div v-if="p.tip" class="fb-upload-tip">{{ p.tip }}</div>
  </template>
</FieldFormItem>
```

`onPickerChange(fileList)`：`addFiles(fileList.map((f) => f.file))` 后清空选择器内部列表（绑定其 fileList）；`acceptStr = Array.isArray(p.accept) ? p.accept.join(',') : String(p.accept ?? '')`；`runtimeReady = designing || typeof services.upload === 'function'`（设计态显示禁用选择器，无告警）；视图内定义本地 `const num = (v: unknown) => (typeof v === 'number' ? v : undefined)`，占位文案与 B 系列约定一致；`onBeforeUnmount(stopAll)`。样式段：`.fb-upload-list.is-picture` 网格卡（约 80px 方卡）、`.is-text` 行列表、进度/错误色用 `rgb(var(--danger-6))`，作用域限定 `fb-upload-` 前缀类名。
- [ ] **Step 4: 运行全绿 + 设计态人工验证** — `pnpm test`（全仓）PASS；`pnpm --filter @tim-form/example-vue-arco dev` 打开设计器拖入上传字段：禁用选择器可见、无告警（记录到提交说明外的人工清单）。
- [ ] **Step 5: 提交** — `git commit -m "feature(vue-arco): 上传视图自绘列表与提交拦截集成"`。

### Task 6: 面板「大小限制」行与收尾

**Files:**
- Modify: `packages/vue-arco/src/designer/editors/FieldPropsEditor.vue`

**Interfaces:**
- Consumes: Task 1 的 `props.maxSizeMb` schema 校验；现有 `num()`/`setProp` helper。

- [ ] **Step 1: 写失败测试** — 面板行无既有测试基建，行为已由 Task 1 的 schema 校验与 Task 3 的视图约束覆盖；本任务验证以类型检查与全量测试为准（面板文案属 B18 不变量：非只读文本输入必有 placeholder）。跳过独立测试步骤。
- [ ] **Step 2: 实现** — upload 模板「数量上限」行之后插入：

```html
<a-form-item label="大小限制 (MB)"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.maxSizeMb)" :min="1" @change="(v: unknown) => setProp('maxSizeMb', v)" /></a-form-item>
```

模板注释更新为「提示→列表样式→多文件→数量→大小限制→类型→拖拽」，删除「大小限制随上传运行时任务」备注。
- [ ] **Step 3: 全绿验证** — `pnpm typecheck && pnpm test && pnpm build`，全部 PASS。
- [ ] **Step 4: 提交** — `git commit -m "ui(vue-arco): 上传面板补大小限制行"`。
