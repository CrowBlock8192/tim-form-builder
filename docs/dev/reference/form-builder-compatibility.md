# FormBuilder 兼容性与环境基线

> 状态：静态审计，2026-12-23。区分**声明版本**（`HOST/package.json`）、**锁定版本**（`HOST/pnpm-lock.yaml`）与**待验证版本**。运行时消费验证由步骤 04/06 执行。
> 路径简写：`HOST/` = `E:\Workspace\E9\admin-app\e9tech\keystone-deliver-ui`，`FB/` = `HOST/src/components/FormBuilder`。

## 1. 结论摘要

- 宿主是 `"type": "module"` 的 Vite 4.3.9 项目，构建目标 `es2019` / `cssTarget: chrome80`，**未启用 legacy 插件**，是纯现代浏览器工程。
- 宿主已在生产依赖中消费 **ESM-only 包 `@tim-tunnel/core@0.1.5`**（由 Vite 8 构建，仅 `import` 导出条件），证明本业务构建链可直接消费 ESM-only 产物，**首发无需 CJS**。
- Arco 在宿主中**未全局注册**，通过 `unplugin-vue-components` + `ArcoResolver` 在宿主源码内按需自动导入；包内模板编译后不会经过该插件，因此包内**必须显式导入 Arco 组件与图标**（见依赖审计 §3.2）。
- 宿主启用了 Tailwind，但 `content` 只扫描 `./index.html` 与 `./src/**`；包迁入 `node_modules` 后其模板中的 Tailwind 原子类**不会再生成**，包内样式必须全部改为自有 SCSS。
- 渲染器实际运行在**微信小程序 / uni-app WebView**（`HOST/src/views/business/keystone/shared/wechat_approval/components/initiate.vue:226-358`），iOS WKWebView 与 Android WebView 是渲染器的真实目标环境；设计器仅桌面使用。

## 2. 版本矩阵

| 包 | 声明范围（package.json） | 锁定版本（pnpm-lock.yaml） | FormBuilder 中的用途 | 状态 | 对新包的建议 |
|---|---|---|---|---|---|
| vue | `~3.3.13`（dependencies） | `3.3.13` | 响应式、provide/inject、SFC | 首轮验证起点 | peer `>=3.3.0`（下限以 3.3.13 验证为准） |
| @arco-design/web-vue | `^2.59.0`（**devDependencies**） | `2.59.0` | 全部表单控件、表单校验、图标、Message | 首轮验证起点 | peer `>=2.59.0`；注意宿主把它放在 devDependencies，消费验证时按"能解析到同一实例"判定 |
| vuedraggable | `^4.1.0` | `4.1.0`（依赖 sortablejs `1.15.7`） | 设计器拖放 | 待验证 | 作为设计器运行依赖打包或声明为依赖；许可 MIT（需在步骤 04 复核） |
| sortablejs | 未直接声明 | `1.14.0` / `1.15.7` | vuedraggable 依赖 | 待验证 | 不直接依赖 |
| lodash-es | `^4.17.21` | `4.18.1` | `cloneDeep`、`sumBy` | 待验证 | 包内改为自实现或声明依赖；避免整包引入 |
| axios | `^1.4.0` | `1.19.0` | 上传、远程数据源 | **移除** | 由 `FormServices` 注入，包内不依赖 axios |
| @vueuse/core | `^10.2.1`（devDependencies） | `10.2.1` | `useFullscreen`（设计器工具栏） | 待验证 | 自实现 `requestFullscreen` 或声明依赖 |
| dayjs | `^1.11.8` | `1.11.23` | 宿主扩展 utc/timezone/customParseFormat；Arco 日期控件内部依赖 | 待验证 | 包内不直接依赖；日期值格式化需与 Arco 的 dayjs 实例一致 |
| i18next-vue | `^5.3.0` | `5.4.0` | `$t` / `useTranslation` | **替换** | 见 §7.1 |
| tailwindcss | `^3.3.2`（devDependencies） | `3.4.19` | 模板原子类 | **替换** | 见 §7.3 |
| sass | `1.63.6`（固定） | `1.63.6` | SCSS 编译 | 构建期 | 新包自选版本 |
| vite | `^4.3.9` | `4.3.9` | 宿主构建 | 已验证消费 ESM-only 包 | 消费示例沿用 Vite 4 |
| @vitejs/plugin-vue | `^4.1.0` | `4.1.0` | 宿主 SFC 编译 | — | — |
| typescript | 未声明（传递依赖） | `6.0.3` | 宿主无类型检查流程 | 待验证 | 新包独立选型；消费端类型解析需在 Vite 4 + TS 场景验证 |
| @tim-tunnel/core | `0.1.5` | `0.1.5` | 宿主已消费的 ESM-only 包 | 已验证 | 作为新包 `exports` / `publishConfig` 的参考模板 |

## 3. 宿主构建链

依据 `HOST/vite.config.js` 与 `HOST/build/plugin/index.js`：

| 项 | 现状 | 对新包的意义 |
|---|---|---|
| 模块格式 | `"type": "module"`，Vite 4.3.9 | ESM 产物可直接消费 |
| 构建目标 | `build.target: 'es2019'`，`cssTarget: 'chrome80'`（`vite.config.js:168-170`） | 宿主自身即按 Chrome 80 等价语法输出，无更低版本承诺 |
| legacy 插件 | 已安装 `@vitejs/plugin-legacy` 但**注释未启用**（`plugin/index.js:138-141`） | 无 IE / 旧浏览器 polyfill 需求 |
| modulePreload | `polyfill: false`（`vite.config.js:175`） | 同上 |
| 压缩 | `minify: 'esbuild'`，构建期 `drop: ['console', 'debugger']`（`vite.config.js:87`） | 源码中的调试 `console.log` 在宿主生产被移除；新包构建应自行剔除 |
| 别名 | `@`、`~@` → `./src`（`vite.config.js:90-91`） | 包内所有 `@/` 引用必须替换 |
| SCSS 注入 | `additionalData: @import '@/styles/variables.scss'`（`vite.config.js:136-138`） | 已核对 `variables.scss` 仅定义 `$namespace`、`cem()` 与断点，FormBuilder 的 SCSS 未使用这些变量，无隐式依赖 |
| Arco 主题 | `vitePluginForArco({ style: 'css' })`；less `modifyVars: arcoblue-6: #f85959` | 宿主主色为红色系，包内只引用 `rgb(var(--primary-6))` 等 CSS 变量，随宿主主题 |
| 预构建 | `optimizeDeps.include` 含 `vuedraggable`、`@arco-design/web-vue/es/_utils/date` | 消费验证时注意预构建后的 Arco 实例唯一性 |

## 4. ESM 消费结论

`HOST/node_modules/.pnpm/@tim-tunnel+core@0.1.5_three@0.182.0/node_modules/@tim-tunnel/core/package.json` 关键字段：`"type": "module"`、`"exports": { ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" } }`，无 `require` 条件、无 CJS 文件；由 Vite 8.3.0 + vite-plugin-dts 5.1.0 构建，devDependencies 中 TypeScript 5.9.3。

该包被宿主 Vite 4.3.9 正常消费，得出：

1. 步骤 00 中"若审计发现业务构建链无法消费 ESM，再评估增加 CJS"的条件**不成立**，首发维持 ESM-only。
2. 新包可沿用 `E:\Npm Public\tunnel-template\packages\core` 的产物结构（`dist/index.js` + `dist/index.d.ts`、`exports` 仅 `import`、`files: ["dist"]`、`publishConfig.access: public`）。
3. 构建工具版本（Vite 8 / vite-plugin-dts 5 / TS 5.9）与宿主 Vite 4 不冲突，步骤 04 可参考，但须以消费示例实测为准。

## 5. 浏览器基线

| 维度 | 证据 | 结论 |
|---|---|---|
| 语法目标 | `es2019` / `chrome80` | 宿主不承诺 Chrome 80 以下；FormBuilder 源码使用 `?.`、`??`、`import.meta`，在宿主由 esbuild 降级 |
| 无 browserslist / 无 polyfill | 根目录无 `.browserslistrc`、`browserslist` 字段 | 浏览器支持范围仅由构建目标隐式决定，无显式承诺 |
| 渲染器真实环境 | `wechat_approval/components/initiate.vue` 通过 `wx.miniProgram`、`uni.navigateBack` 与小程序通信；`upload-widget.vue:202` 有 `@media (max-width: 768px)` 规则 | 渲染器在**移动端 WebView** 中使用：iOS WKWebView（Safari 内核）与 Android WebView（Chromium）须纳入渲染器验证矩阵 |
| 设计器环境 | 仅 `cfg_center/proc_form/dialog/edit.vue` 在后台全屏弹窗中使用 | 桌面 Chrome / Edge 为主 |

建议首发基线：

- 设计器：近两年 Chrome、Edge、Firefox、Safari 桌面版。
- 渲染器：同上，外加 iOS WKWebView 与 Android WebView 的近两年版本（具体最低系统/微信客户端版本**待业务确认**，见 §9）。
- 包内构建目标由步骤 04 设定，不低于宿主的 `es2019`；浏览器 API 使用范围（如 `ResizeObserver`、`crypto.randomUUID`）需单独核对。

## 6. Node 与包管理器基线

| 项 | 现状 | 建议 |
|---|---|---|
| 宿主 `engines` / `.nvmrc` | 均不存在 | 不构成约束 |
| 宿主锁文件 | `pnpm-lock.yaml`，`lockfileVersion: '9.0'` | 宿主用 pnpm；新仓库同样采用 pnpm（步骤 03 已确认） |
| 本机工具链 | Node `v24.18.0`、pnpm `12.4.1`、npm `11.16.0` | Node 24 为当前 LTS，可作为新仓库开发与 CI 版本；建议在根 `package.json` 固定 `engines` 与 `packageManager` 字段（步骤 03/04） |
| 发布账号 | 发布时本机登录，凭证不入库（步骤 00 已确认） | — |

## 7. 宿主运行环境约束

### 7.1 国际化

- 宿主使用 `i18next` + `i18next-vue@5.4.0`（`HOST/src/locale/index.js:1-3`），语言存于 `localStorage['arco-locale']`，支持 `zh` / `en`。
- FormBuilder 的文案全部以**中文原文作为 i18n key**（如 `$t('复制')`、`$t('请从左侧拖曳或点击控件绘制您的表单')`），翻译位于 `HOST/src/locale/basic_components/{zh,en}.json`。
- 另有未走 i18n 的硬编码中文：`TranslationWidget` 映射（`FB/utils/constants.js:24-43`）、必填提示 `'${label}为必填项！'`（`widget-renderer/index.vue:63`）、`'删除成功' / '删除失败'`（`upload-widget.vue:123-125`）、`'操作终止 / 操作失败'`（`upload-widget copy.vue:120-126`）。
- **对新包的要求**：不依赖宿主 `@/locale`；自带 zh-CN / en 文案表，并提供 `t` / locale 注入点；业务页面按 `docs/rules/frontend-page-coding-standard.md`（该文件已从仓库移除，此处引用 `114b4a2` 中的版本）直接使用中文。

### 7.2 组件解析方式

- `HOST/src/main.js` 未 `app.use(ArcoVue)`；`a-*` 组件由 `unplugin-vue-components` + `ArcoResolver({ sideEffect: true })` 按需导入（`plugin/index.js:85-94`），`icon-*` 由 `unplugin-auto-import` + `ArcoResolver` 解析（`plugin/index.js:78-81`）。
- `Components({ dirs: ['src/components'] })` 使 `src/components/MonacoEditor/index.vue` 等宿主组件以全局名解析（`HOST/src/components.d.ts:87`），FormBuilder 模板中的 `<MonacoEditor>` 由此生效。
- `vite-plugin-vue-setup-extend` 使 `<script setup name="...">` 生效（`plugin/index.js:105`），`import.meta.globEager` 按 `name` 收集字段组件。
- **对新包的要求**：预编译产物的渲染函数通过 `resolveComponent` 查找全局注册，宿主无全局 Arco，因此包内所有 Arco 组件与图标必须显式 `import`；`MonacoEditor` 为宿主组件，不得作为依赖。

### 7.3 样式环境

- Tailwind `content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}']`（`HOST/tailwind.config.js:3`），preflight 未关闭；`switch-widget.vue:2` 注释明确记录 Tailwind 干扰 Arco 开关颜色，需 `!important` 修正。
- `FB/styles/index.scss:122` 使用 `var(--tw-ring-color)`，该变量仅由 Tailwind 定义。
- FormBuilder 消费的 Arco CSS 变量：`--color-bg-3`、`--color-neutral-2/3/6`、`--color-border`、`--color-border-2/3`、`--color-fill-2/3`、`--color-primary-light-1`、`--primary-6`、`--success-1`。
- **对新包的要求**：不依赖 Tailwind 原子类与 preflight；只依赖 Arco CSS 变量（宿主使用 Arco 即存在）。

### 7.4 认证与环境注入

- `getToken()` 读取 sessionStorage（`HOST/src/utils/auth.js:13-15`）；`fileUploadApi` 固定注入 `Authorization` 与 `Token-Type`（`HOST/src/api/common/index.js:11-19`）。
- `HOST/src/main.js:36-59` 对 `Table.setup` 做了运行时补丁，依赖 Arco 模块单例；新包必须与宿主解析到同一 Arco / Vue 实例（peerDependencies + 构建外部化）。

## 8. 消费验证清单（交步骤 04 产出、步骤 06 固化）

| # | 检查项 | 判定依据 |
|---|---|---|
| V1 | 在 Vite 4.3.9 + Vue 3.3.13 + Arco 2.59.0 的最小工程中安装打包产物 | 设计器与渲染器可挂载，无 `Failed to resolve component` 警告 |
| V2 | 宿主保留自动导入插件时，包内显式导入的 Arco 组件与宿主为同一实例 | `Table.setup` 补丁等宿主逻辑不受影响；无重复 Vue/Arco 被打包 |
| V3 | 类型解析 | `import type { FormSchema } from '@tim-form/form-builder'` 在 TS 工程（含 TS 5.x/6.x）可解析 |
| V4 | 样式 | 引入 `@tim-form/form-builder/style.css` 后，在宿主主题（红色主色）下渲染正常；不依赖 Tailwind |
| V5 | 移动 WebView | 渲染器在 iOS WKWebView / Android WebView 完成填写、校验、上传 |
| V6 | peer 范围扩展 | Vue 3.4/3.5、Arco 2.6x 组合抽样验证，记录通过/失败 |

## 9. 待确认项

1. 移动端 WebView 的最低承诺（iOS 系统版本 / 微信客户端版本 / Android 内核版本）——影响渲染器验证矩阵与可用的浏览器 API。
2. 业务是否存在比"近两年"更旧的桌面浏览器要求——若无，按 §5 基线执行。
3. `docs/rules/project_architecture.md`（已从仓库移除，此处引用 `114b4a2` 中的版本）描述的是 `apps/web/src` 结构，步骤 03 规划的消费示例目录为 `examples/vue-arco/`，实施前需统一目录约定。
4. `docs/rules/code-commit-standard.md` 的分支模型为 `master` / `stable`，本仓库当前默认分支为 `main`，是否需要调整仓库分支或规则文档。
