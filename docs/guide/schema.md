# Schema 协议

表单的全部内容由一份 JSON Schema 描述，设计器产出它、渲染器消费它。本页是协议速查，完整规范见开发文档的参考资料区。

## 顶层结构

```json
{
  "schemaVersion": 1,
  "form": { "layout": "vertical", "size": "medium", "labelAlign": "left" },
  "nodes": [],
  "dataSources": {},
  "extensions": {}
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `schemaVersion` | `1` | 协议版本号，结构升级时据此迁移 |
| `form` | `FormConfig` | 表单级配置：`layout` 布局（vertical/horizontal/inline）、`size` 尺寸、`labelAlign` 标签对齐 |
| `nodes` | `FormNode[]` | 节点数组，表单的主体 |
| `dataSources` | 可选 | 命名数据源声明，供字段按 id 引用 |
| `extensions` | 可选 | 宿主自定义扩展数据 |

## 三类节点

每个节点以 `kind` 分三类：

| kind | 用途 | 例子 |
| --- | --- | --- |
| `field` | 数据字段，参与取值与校验 | input、select、date-picker |
| `display` | 纯展示，不产生数据 | button、typography、divider |
| `layout` | 布局容器，嵌套子节点 | grid、tab |

```json
{ "kind": "field", "id": "name", "type": "input", "label": "姓名", "required": true }
{ "kind": "display", "id": "d1", "type": "divider", "label": "分割线" }
{ "kind": "layout", "id": "l1", "type": "grid", "regions": [] }
```

## 字段节点常用属性

| 属性 | 说明 |
| --- | --- |
| `id` | 节点唯一标识，也是 `FormValues` 的键 |
| `type` | 控件类型，可选值见[内置字段](./fields) |
| `label` | 显示标签，`hideLabel: true` 可隐藏 |
| `required` | 必填校验 |
| `defaultValue` | 默认值 |
| `source` | 选项数据源（select/radio/checkbox/cascader） |
| `props` | 透传给底层 Arco 组件的属性（如 upload 的 `listType`） |
| `hidden` | 静态隐藏：不渲染、不校验、保留值 |
| `reactions` | 联动反应声明，值变化时由渲染器执行 |
| `extensions` | 宿主扩展数据（设计器的编辑态如数据源模式存这里） |

## 静态数据源

选项类字段的 `source.kind = 'static'`：

```json
{
  "kind": "field",
  "id": "gender",
  "type": "select",
  "label": "性别",
  "source": {
    "kind": "static",
    "options": [
      { "label": "男", "value": "M" },
      { "label": "女", "value": "F" }
    ]
  }
}
```

`source.kind` 还支持 `provider`（命名数据源，由宿主运行时注入）。

## 嵌套布局

`grid`（栅格分栏，`regions` 用 `span` 定宽，合计 24 栅格）与 `tab`（标签页分区，`regions` 用 `label` 命名）都以 `regions` 承载子节点，可任意嵌套：

```json
{
  "kind": "layout",
  "id": "l1",
  "type": "grid",
  "regions": [
    { "id": "l1-r0", "span": 12, "nodes": [{ "kind": "field", "id": "city", "type": "select", "source": { "kind": "static", "options": [] } }] },
    { "id": "l1-r1", "span": 12, "nodes": [{ "kind": "field", "id": "age", "type": "input-number" }] }
  ]
}
```

```json
{
  "kind": "layout",
  "id": "l2",
  "type": "tab",
  "regions": [
    { "id": "l2-r0", "label": "基本信息", "nodes": [{ "kind": "field", "id": "name", "type": "input" }] },
    { "id": "l2-r1", "label": "其他", "nodes": [{ "kind": "field", "id": "remark", "type": "textarea" }] }
  ]
}
```

下面是栅格与标签页嵌套的实际渲染效果：

<DemoSchemaNest />

<script setup>
import DemoSchemaNest from './demos/DemoSchemaNest.vue'
</script>

## 校验

`validateSchema` 对 Schema 做结构校验，返回问题列表（`path` 定位 + `code` 分类），保存或导入前调用：

```ts
import { validateSchema, arcoAdapter } from '@tim-form/form-builder'

const issues = validateSchema(schema, {
  reactionsEnabled: true,
  declaredNamespaces: arcoAdapter.namespaces,
})
```

设计器实例上也有一键版：`designerRef.value.validateSchema()`。
