# @tim-form/form-builder-vue-arco

表单设计器与渲染器的 Arco Design 适配层：字段/布局/展示视图、设计器画布与属性编辑器、样式，以及默认组合 `FormDesigner` / `FormRenderer`。显式导入 Arco，不依赖自动导入插件。

## 安装

```bash
pnpm add @tim-form/form-builder-vue-arco
```

peer 依赖：`vue >= 3.3 < 4`、`@arco-design/web-vue >= 2.59.0 < 3`（需在宿主注册 Arco 组件，或整包引入 `ArcoVue`）。

## 公开入口

| 导出 | 说明 |
| --- | --- |
| `FormDesigner` | 控件面板 + 设计画布 + 属性面板 + 工具栏的默认设计器组合 |
| `FormRenderer` | 默认渲染器组合 |
| `arcoAdapter` | 适配器定义：18 类节点视图与命名空间声明 |
| `ARCO_NAMESPACE` / `DATA_SOURCE_MODE_NAMESPACE` | 适配器解释与设计器编辑态的 `extensions` 命名空间 |

样式按需引入：

```ts
import '@tim-form/form-builder-vue-arco/style.css'
```

## License

MIT
