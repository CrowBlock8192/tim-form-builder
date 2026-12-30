# 设计器 UI 对齐参考图抛光 — 设计稿

日期:2026-12-25
状态:待评审
参考:`docs/add-info/image.png`(form-create-designer 风格:白底、细边框、蓝色仅做激活态)

## 意图与背景

参考项目 UI 比当前设计器精致:控件库卡片带图标、工具栏图标化 + 激活态、右侧双页签、画布圆角。当前实现是旧版 1:1 迁移,结构接近但缺"抛光层"。本次为纯视觉对齐:**只动模板与样式,不碰拖拽/Schema/受控快照逻辑,不加依赖**。

## 目标 / 非目标

目标:

- 左侧控件库:双列图标卡片、分组可折叠(▾)、悬浮主色描边
- 工具栏:设备切换图标按钮(激活蓝底反白)、撤销/重做/全屏图标化、右侧预览/Schema/清空带图标
- 属性面板:组件设置/表单设置双页签,选中节点自动切到组件设置
- 画布:白纸恒定圆角 + 空态文案细节

非目标:

- 不把 Arco 控件重绘成 Element 灰底填充(保持 Arco 原生观感)
- 不动渲染器、不改分组命名(布局/基础/展示按注册表分类)
- 不引入新依赖(图标全部来自 `@arco-design/web-vue/es/icon`,显式导入,与 `OptionsList.vue` 同一方式)

## 候选方案

1. **完整对齐(采纳)**:四个区域全改,对齐参考图观感。改动面约 6 个文件,全部表现层。
2. 轻量抛光:只改控件库 + 工具栏。已否,用户要完整对齐。

## 设计

### 图标映射(新增 `designer/widget-icons.ts`:type → Icon 组件,fallback `IconNav`)

| type | 图标 | type | 图标 |
| --- | --- | --- | --- |
| grid | IconApps | radio | IconRecord |
| tab | IconLayout | checkbox | IconCheckSquare |
| input | IconEdit | switch | IconSwap |
| textarea | IconAlignLeft | rate | IconStar |
| input-number | IconFormula | slider | IconSound |
| input-tag | IconTag | date-picker | IconCalendar |
| select | IconList | cascader | IconMindMapping |
| upload | IconUpload | button | IconLaunch |
| divider | IconMinus | typography | IconH1 |

工具栏:IconDesktop / IconMobile / IconUndo / IconRedo / IconFullscreen / IconEye / IconCode / IconDelete。
以上名称已对照 `@arco-design/web-vue@2.59 es/icon` 实际导出核实;switch/slider 语义最接近的近似图标,实现时观感可微调;未映射类型(未来注册的自定义控件)回落 IconNav。

### 左侧控件库(`WidgetsPanel.vue`)

- 分组标题行:▾(IconCaretDown,折叠时旋转)+ 标题,点击整行切换折叠(本地 `ref<Set>`),默认全展开
- 条目双列 grid(`repeat(2, 1fr)`,gap 6px):图标 14px + 文字,浅灰底 `--color-fill-2`、1px 边框、圆角 4px、min-height 28px
- 悬浮:文字/图标/边框转主色,边框实线(替换现有 dashed)
- 面板宽 208px → 240px;保留现有 3D 半圆折叠柄

### 工具栏(`Toolbar.vue`)

- 左:设备组(桌面 IconDesktop / 移动 IconMobile;激活态 primary 底白字圆角 4px,非激活透明底灰字)+ 竖分隔线 + 撤销/重做/全屏纯图标按钮(title 提示)+ Schema 错误 tag(保留)
- 右:预览(IconEye+文字)/ Schema(IconCode+文字)/ 清空(IconDelete+文字,popconfirm 保留)
- 功能(modal、undo/redo、fullscreen、导入导出)全部不变

### 属性面板(`AttributePanel.vue`)

- 顶部 `a-tabs`(`justify`,defaultActiveKey=`form`):「组件设置」「表单设置」
- watch `canvas.selectedId`:选中节点 → `activeTab='component'`;取消选中 → `'form'`
- 原「表单配置」内容移入表单设置 pane,节点属性内容移入组件设置 pane;原 `__title` 行删除(页签即标题),`a-divider` 分组保留
- 允许手动切页签;再选节点时强制回组件设置

### 画布(`FormDesigner.vue` paper + `style.scss`)

- paper 恒定圆角 4px(现在仅 mobile 模式有),保留 1px ring 描边
- 空态文案颜色 `--color-text-4`,居中不变

### 样式(`style.scss`)

- 调整:`.fb-widget-chip`(图标布局 + 新悬浮态)、`.fb-widgets-panel__group-title`(可点击)、工具栏图标按钮态、paper 圆角
- 遵循现有 token 用法(`var(--color-*)` / `rgb(var(--primary-*)`)

## 验证

- `pnpm --filter @tim-form/form-builder-vue-arco typecheck && build`
- 既有 vitest 全绿(表现层改动不应影响)
- `examples/vue-arco` 起 dev,对照参考图逐区域核对(前后截图对比)

## 遗留

- 具体图标观感实现时微调,以 `es/icon` 实际导出为准
