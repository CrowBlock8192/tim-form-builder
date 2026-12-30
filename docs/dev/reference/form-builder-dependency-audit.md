# FormBuilder 依赖审计

> 状态：静态审计，2026-12-23。范围为 `FB/**` 全部源码与宿主接入点。
> 路径简写：`HOST/` = `E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui`，`FB/` = `HOST/src/components/FormBuilder`。

## 1. 结论摘要

FormBuilder 与宿主之间存在 **9 类运行时耦合** 与 **3 类编译期耦合**，全部必须改造后才能迁出：

| # | 耦合 | 严重度 | 处理方向 |
|---|---|---|---|
| 1 | `@/utils`（`generateUID`） | 高 | 包内自实现，保持 8 位格式 |
| 2 | `@/api/common`（`fileUploadApi`）+ `@/utils/auth`（`getToken`） | 高 | 由 `FormServices` 注入 |
| 3 | `@/locale`（`useCustomI18n`、`$t`） | 高 | 自带文案表 + `t` 注入 |
| 4 | 宿主全局组件 `MonacoEditor`（隐式） | 中 | 以轻量 JSON 编辑器替代 |
| 5 | 直接调用 `axios`（上传、远程数据源） | 高 | 全部移除，改为注入 |
| 6 | Tailwind 原子类 + preflight | 中 | 全部改写为自有 SCSS |
| 7 | Arco 组件/图标自动导入（隐式） | 高 | 显式 `import` |
| 8 | `@vueuse/core`（`useFullscreen`） | 低 | 自实现 |
| 9 | `eval` 执行 Schema 中的 JSON 字符串 | **安全** | 移除，见 §8 |

编译期耦合：`import.meta.globEager`（按 `name` 收集字段组件）、`<script setup name>`（`vite-plugin-vue-setup-extend`）、`unplugin-vue-components` 自动解析。三者均依赖宿主 Vite 插件链，**预编译产物不可用**，需改为显式注册表。

## 2. 运行时 npm 依赖

| 包 | 引用位置 | 用途 | FB 内使用方式 | 处理 |
|---|---|---|---|---|
| vue | 全部 | 响应式 / SFC | `defineComponent`、`<script setup>`、provide/inject | peer |
| @arco-design/web-vue | 35 个组件、11 个图标、`Message` | 控件、校验、反馈 | 模板 `a-*`（自动导入） | peer + 显式 import |
| vuedraggable | `design-panel/index.vue` | 设计器拖放 | `import draggable from 'vuedraggable'` | 声明为设计器依赖 |
| sortablejs | — | vuedraggable 依赖 | 未直接引用 | 不直接依赖 |
| lodash-es | `hooks/widgets.js` | `cloneDeep`、`sumBy` | `import { cloneDeep, sumBy } from 'lodash-es'` | 自实现 |
| axios | `upload-widget.vue`、`hooks/data-source.js` | 上传、远程数据源 | `import axios from 'axios'` | **移除** |
| @vueuse/core | `design-toolbar.vue` | `useFullscreen` | `import { useFullscreen } from '@vueuse/core'` | 自实现 |

版本与锁定信息见 `form-builder-compatibility.md` §2。

## 3. 宿主模块依赖（`@/` 别名）

| 模块 | FB 引用位置 | 宿主实现 | 说明 | 处理 |
|---|---|---|---|---|
| `@/utils` → `generateUID(len = 8)` | `hooks/widgets.js` | `HOST/src/utils/index.js:822` | 生成节点 `uid`，是持久化数据的 value key | 包内实现同格式生成器（大小写字母+数字，8 位），迁移时原样保留 |
| `@/api/common` → `fileUploadApi` | `utils/method.js` → `upload-widget.vue` | `HOST/src/api/common/index.js:11` | 固定注入 `Authorization` / `Token-Type`；`...config` 后再写 `headers:`，**调用方 headers 被覆盖**；`controller` 被忽略 | 由 `FormServices.upload` 注入 |
| `@/utils/auth` → `getToken` | `upload-widget.vue`（删除） | `HOST/src/utils/auth.js:13`，sessionStorage | 删除文件时读 token | 由 `FormServices.removeFile` 注入 |
| `@/locale` → `useCustomI18n` | `design-toolbar.vue` | i18next-vue | 语言切换 | 包内自带 zh-CN / en |
| `MonacoEditor`（全局组件） | `attribute-panel`（select json、cascader）、`design-toolbar.vue` | `HOST/src/components/MonacoEditor/index.vue`，经 `dirs: ['src/components']` 全局解析 | JSON 编辑 / 预览 | 替换为轻量 JSON 编辑器（textarea + 校验），不依赖 Monaco |

## 4. 编译期依赖

| 依赖 | 位置 | 作用 | 迁出后的问题 | 处理 |
|---|---|---|---|---|
| `import.meta.globEager('./*.vue')` | `field-widgets/index.js`、`attribute-panel/widgets/index.js` | 以 `name` 为 key 收集字段组件 / 属性编辑器 | `globEager` 在 Vite 3+ 已废弃（宿主靠兼容层运行）；预编译包无法按文件名惰性收集 | 改为显式注册表 `registry: Record<WidgetType, Component>` |
| `<script setup name="...">` | `FormDesign.vue`（`FormDesigner`）、`FormRender.vue`（`FormRender`） | 组件名 | 依赖 `vite-plugin-vue-setup-extend` | 改用 `defineOptions({ name })`（Vue ≥3.3）或 `defineComponent` |
| `unplugin-vue-components` + `ArcoResolver` | 所有模板 `a-*` / `icon-*` | 自动导入 | 包产物为已编译渲染函数，`resolveComponent` 运行时查找，宿主无全局 Arco → **运行时告警且控件不渲染** | 所有 Arco 组件与图标显式 `import` |
| Tailwind `content` | 所有模板 | 原子类生成 | `content` 不含 `node_modules` → 样式丢失 | 改写为 SCSS（见 §6） |

## 5. Arco 使用面

- **组件（35）**：`a-form`、`a-form-item`、`a-input`、`a-input-number`、`a-textarea`、`a-input-tag`、`a-select`、`a-select-option`、`a-radio`、`a-radio-group`、`a-checkbox`、`a-checkbox-group`、`a-switch`、`a-rate`、`a-slider`、`a-cascader`、`a-date-picker`、`a-upload`、`a-button`、`a-typography`（含 `title`/`text`）、`a-divider`、`a-row`、`a-col`、`a-tabs`、`a-tab-pane`、`a-card`、`a-tooltip`、`a-modal`、`a-dropdown`、`a-doption`、`a-icon`（占位）、`a-badge`、`a-space`、`a-empty`、`a-spin`。
- **图标（11）**：`icon-drag-arrow`、`icon-copy`、`icon-delete`、`icon-minus`、`icon-desktop`、`icon-mobile`、`icon-fullscreen`、`icon-fullscreen-exit`、`icon-eye`、`icon-eraser`、`icon-nav`。
- **命令式 API**：`Message`（上传成功/失败/删除）。
- **表单语义（已核对 2.59.0 源码）**：
  - `form.validate()` **永不 reject**，校验失败返回 `undefined`，成功返回表单值对象；因此 `FormRender.getValue()` 在失败时返回 `undefined`，调用方必须判空（步骤 02 文档中"抛出"的表述需修正）。
  - 表单级 `disabled` 经 `form-item.computedDisabled` → `useFormItem.mergedDisabled` 级联到**所有**控件，包括 `a-upload`。
  - 控件默认值保存在组件内部 `_value = ref(props.defaultValue)`，**挂载时不会写入 `formModel`**；未触碰的必填字段值为 `undefined`。
- **新包要求**：peer 依赖 `@arco-design/web-vue`；构建时 external；所有组件与图标显式导入；`Message` 需通过 `App.use(ArcoVue)` 或显式导入 `Message`（宿主未全局安装，**必须显式导入**）。

## 6. 样式

| 项 | 现状 | 处理 |
|---|---|---|
| 引入方式 | `styles/index.scss` 在 5 个 SFC 中以 `<style scoped>@import` 引入（`FormDesign.vue`、`design-panel/index.vue`、`draggable-wrapper.vue`、`nested-wrapper.vue`、`widget-renderer/index.vue`） | 合并为单一 `styles/index.css`，由消费方显式 `import '@tim-form/form-builder/style.css'` |
| Tailwind | `FormDesign.vue` 根节点 `flex flex-col h-full overflow-hidden overflow-x-auto min-w-[980px]`；设计面板、工具栏、属性面板大量使用；`switch-widget.vue` 用 `!important` 抵消 preflight | 全部改写为 BEM 风格自有 class |
| CSS 变量 | `--tw-ring-color`（`styles/index.scss:122`）、Arco 变量 10 个（见兼容性文档 §7.3） | 移除 `--tw-ring-color`；保留 Arco 变量并补充 fallback |
| 渲染器 | `FormRender.vue` 及其子组件**无样式** | 渲染器同样需要少量自有样式（栅格、标签页） |
| 媒体查询 | `upload-widget.vue:202` `@media (max-width: 768px)` | 保留，作为移动 WebView 适配点 |

## 7. 国际化

- `TranslationWidget`（`utils/constants.js:24-43`）为 18 个控件的中文名映射，**未走 i18n**。
- 其余文案通过 `$t('中文原文')` 走 i18next，翻译在 `HOST/src/locale/basic_components/{zh,en}.json`；key 即中文原文。
- 硬编码中文：`'${label}为必填项！'`、`'删除成功' / '删除失败'`、`'操作终止 / 操作失败'`。
- **新包**：自带 `zh-CN` / `en-US` 文案表（沿用中文 key 以减少迁移成本），暴露 `locale` prop 与 `t` 注入；`rules` 中的 `message` 由用户在 Schema 中填写，不翻译。

## 8. 调试残留与危险代码

| 类型 | 位置 | 说明 | 处理 |
|---|---|---|---|
| `eval` | `hooks/data-source.js` json 分支 | `eval(staticData)` 执行用户输入字符串 | **移除**，改 `JSON.parse` + `SchemaIssue` |
| 死文件 | `field-widgets/upload-widget copy.vue` | 与 `upload-widget.vue` 同 `name`，glob 收集时互相覆盖 | 删除 |
| `console.log` | `FormDesign.vue:62`、`FormRender.vue:81`、`design-panel`、`widgets-panel` 等约 10 处 | 组件卸载日志 | 删除 |
| `console` 残留 | `upload-widget.vue` | 上传响应打印 | 删除 |
| 未使用变量 | `widget-renderer/index.vue` `reuired`（拼写错误） | — | 删除 |
| 死配置 | `widget.config.js` `icon` 字段 | 面板实际用 `<icon-nav />` | 保留字段但不使用，或迁移时移除（待步骤 02） |
| 副作用 | `button/typography/divider` 组件 `onMounted` `Object.assign(config, …)` | **渲染器修改 Schema** | 迁移时在 `normalize` 阶段补齐默认值 |

## 9. 依赖矩阵

| 依赖 | 来源 | 用途 | 类型 | 目标处理 | 验证责任 | 决策 |
|---|---|---|---|---|---|---|
| vue | npm | 框架 | peer | 保留 | 步骤 04 消费验证 | 已定 |
| @arco-design/web-vue | npm | 控件 | peer | 保留，显式导入 | 步骤 04 V1/V2 | 已定 |
| vuedraggable + sortablejs | npm | 拖放 | dependency | 保留（设计器专用） | 步骤 04 V1；许可复核 | 待确认 |
| lodash-es | npm | `cloneDeep`/`sumBy` | — | 自实现替代 | 步骤 03 | 已定 |
| axios | npm | 上传/远程 | — | 移除 | 步骤 02 协议 | 已定 |
| @vueuse/core | npm | 全屏 | — | 自实现替代 | 步骤 03 | 已定 |
| i18next-vue | npm | i18n | — | 自带文案 | 步骤 03 | 已定 |
| tailwindcss | npm | 样式 | — | 移除 | 步骤 03 | 已定 |
| `@/utils` | 宿主 | uid | 模块 | 自实现 | 迁移单测 | 已定 |
| `@/api/common` | 宿主 | 上传 | 模块 | 注入 | 步骤 06 宿主接入 | 已定 |
| `@/utils/auth` | 宿主 | token | 模块 | 注入 | 步骤 06 宿主接入 | 已定 |
| `@/locale` | 宿主 | i18n | 模块 | 自带文案 | 步骤 03 | 已定 |
| `MonacoEditor` | 宿主 | JSON 编辑 | 组件 | 替代 | 步骤 03 | 已定 |
| `import.meta.globEager` | Vite | 组件收集 | 编译期 | 显式注册表 | 步骤 03 | 已定 |
| `<script setup name>` | Vite 插件 | 组件名 | 编译期 | `defineOptions` | 步骤 03 | 已定 |
| ArcoResolver | Vite 插件 | 自动导入 | 编译期 | 显式 import | 步骤 04 | 已定 |

## 10. 耦合处理建议

1. **uid 生成**：包内 `generateUid()` 与宿主 `generateUID(8)` 格式一致；迁移已有 Schema 时 `uid` 原样保留，新增节点由包生成。
2. **上传与删除**：`FormServices.upload(file, node, { onProgress, signal }) => Promise<UploadResult>`、`removeFile(file, node)`；宿主在 `apps/web`/示例中实现，包内不出现 `axios`、`getToken`。
3. **i18n**：`FormServices.t` 可选注入；未注入时使用内置 zh-CN。
4. **JSON 编辑**：设计器内置 `<textarea>` + `JSON.parse` 校验 + 错误定位；Monaco 不再需要。
5. **显式注册表**：`core` 包导出 `widgetRegistry`，`vue-arco` 包负责注册；消费方可追加自定义控件。
6. **样式**：`@tim-form/form-builder/style.css` 单文件；类名前缀 `tfb-`；只依赖 Arco CSS 变量并带 fallback。
7. **Arco `Message`**：显式 `import { Message } from '@arco-design/web-vue'`；或改为组件内 `a-alert`，避免依赖 `app.use`。**建议改为 `a-alert` / 事件通知**，减少对全局 `Message` 配置的依赖。

## 11. 交步骤 02 / 03 的决策项

| # | 决策 | 建议方 | 说明 |
|---|---|---|---|
| D1 | `vuedraggable` 作为 `dependencies` 还是 peer | 03 | 设计器专用，建议 dependencies；体积与许可在 04 复核 |
| D2 | 是否保留 `icon` 字段于新 Schema | 02 | 旧数据含该字段；建议迁移时丢弃或忽略 |
| D3 | 远程数据源（`dataSourceType: 'remote'`）首发是否支持 | 02 | 现状已损坏（`options.value = res.value`），建议首发仅静态 + `providers` |
| D4 | `FormServices.t` 的签名 | 02 | `(key: string, params?: Record<string, unknown>) => string` |
| D5 | `MonacoEditor` 替代方案的范围 | 03 | 仅 JSON 编辑；是否需要语法高亮待定 |
| D6 | Arco `Message` 是否使用 | 02 | 建议改为组件内提示 |
