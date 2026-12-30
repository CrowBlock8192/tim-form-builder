# @tim-form/form-builder-vue

表单设计器与渲染器的 Vue 3 集成层：状态桥接、拖放、受控事件、联动执行与视图注册接口。不含任何 UI 库，视图由适配器包提供（如 `@tim-form/form-builder-vue-arco`）。

## 安装

```bash
pnpm add @tim-form/form-builder-vue
```

peer 依赖：`vue >= 3.3 < 4`。

## 公开入口

| 导出 | 说明 |
| --- | --- |
| `useFormRenderer` | 渲染器运行时：受控值、校验、联动与上传状态 |
| `useFormDesigner` | 设计器运行时：受控快照（`update:schema` 唯一入口）、选中态、撤销/重做、导入 |
| `NodeView` | 字段/布局/展示节点的统一渲染出口 |
| `useReactions` | 联动执行器（watch/条件/动作，含环与冲突校验） |
| `useUploadField` | 上传字段运行时 |
| `defineAdapter` | 视图适配接口：`renderer` / `designer` / `propsEditor` 与 `namespaces` 声明 |
| `validateSchema` / `createNode` 等 | 转发的核心协议函数（适配器无需直连 core） |

自研 UI 库适配或宿主定制视图时依赖本包；直接使用默认 Arco 组合装 `@tim-form/form-builder` 即可。

## License

MIT
