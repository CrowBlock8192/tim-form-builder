# 内置字段

设计器与渲染器内置 18 类节点，按用途分三组。目录数据与 `builtinTypes` 导出一致，设计器组件面板即按此渲染。

## 字段组件（13 类）

| type | 名称 | 值类型 | 默认行为 |
| --- | --- | --- | --- |
| `input` | 输入框 | string | 单行文本 |
| `textarea` | 文本框 | string | 多行文本 |
| `input-number` | 数字输入框 | number | 数值步进 |
| `input-tag` | 标签输入框 | array | 标签集合 |
| `select` | 下拉选择器 | string | 自带静态示例选项 |
| `radio` | 单选框组 | string | 自带静态示例选项 |
| `checkbox` | 多选框组 | array | 自带静态示例选项，默认值 `[]` |
| `switch` | 开关 | boolean | 开/关切换 |
| `rate` | 评分 | number | 星级评分 |
| `slider` | 滑块 | number | 区间滑动 |
| `date-picker` | 日期选择器 | number | 日期（时间戳值） |
| `cascader` | 级联选择器 | string | 需配置选项数据源 |
| `upload` | 上传 | file | 默认 `listType: 'picture'`，上传服务由宿主注入 |

## 展示组件（3 类）

| type | 名称 | 默认行为 |
| --- | --- | --- |
| `button` | 按钮 | 可配 variant/shape/size/status |
| `typography` | 文本 | 可配 variant |
| `divider` | 分割线 | 可配 orientation/lineType |

## 布局容器（2 类）

| type | 名称 | 说明 |
| --- | --- | --- |
| `grid` | 栅格 | `regions` 按 `span` 分栏（合计 24），默认两列各 12 |
| `tab` | 标签页 | `regions` 按 `label` 分区，默认两个标签页 |

## 逐个预览

13 类字段 + 分割线 + 栅格嵌套的实际渲染（下拉/单选/多选/级联带静态示例选项）。上传字段在文档站未注入 `services.upload`，按契约显示占位提示——宿主注入上传服务后即为可用控件：

<DemoFields />

<script setup>
import DemoFields from './demos/DemoFields.vue'
</script>
