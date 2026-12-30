import type { DataSourceOption, FieldNode, FormNode, WidgetTypeMeta } from '../schema/types.js'

/**
 * 首发 18 类内置节点的协议元数据。
 * 规范：docs/dev/reference/form-builder-schema-spec.md §3。默认 props 来自旧设计器 widget.config.js 与审计决议。
 */

const field = (
  type: string,
  valueType: WidgetTypeMeta['valueType'],
  title: string,
  placeholder?: string,
  defaultNode?: () => Partial<FormNode>,
): WidgetTypeMeta => ({ type, title, kind: 'field', category: 'field', valueType, placeholder, defaultNode })

const display = (type: string, title: string, defaultNode?: () => Partial<FormNode>): WidgetTypeMeta => ({
  type,
  title,
  kind: 'display',
  category: 'display',
  valueType: 'none',
  defaultNode,
})

const layout = (type: string, title: string, defaultNode?: () => Partial<FormNode>): WidgetTypeMeta => ({
  type,
  title,
  kind: 'layout',
  category: 'layout',
  valueType: 'none',
  defaultNode,
})

const defaultOptions = (prefix: string): DataSourceOption[] => [
  { label: `${prefix}1`, value: `${prefix} 1` },
  { label: `${prefix}2`, value: `${prefix} 2` },
]

const staticSource = (options: DataSourceOption[]) => ({ kind: 'static' as const, options })

const node = (type: string, extra: Partial<FieldNode> = {}): (() => Partial<FormNode>) => () => ({ type, ...extra })

export const builtinTypes: Record<string, WidgetTypeMeta> = {
  'input': field('input', 'string', '输入框', '请输入'),
  'textarea': field('textarea', 'string', '文本框', '请输入'),
  'input-number': field('input-number', 'number', '数字输入框', '请输入数字'),
  'input-tag': field('input-tag', 'array', '标签输入框', '请输入'),
  'select': field('select', 'string', '下拉选择器', '请选择', node('select', { source: staticSource(defaultOptions('下拉选项')) })),
  'radio': field('radio', 'string', '单选框组', undefined, node('radio', { source: staticSource(defaultOptions('单选项')) })),
  'checkbox': field('checkbox', 'array', '多选框组', undefined, node('checkbox', { source: staticSource(defaultOptions('多选项')), defaultValue: [] })),
  'switch': field('switch', 'boolean', '开关'),
  'rate': field('rate', 'number', '评分'),
  'slider': field('slider', 'number', '滑块'),
  'date-picker': field('date-picker', 'number', '日期选择器'),
  'cascader': field('cascader', 'string', '级联选择器', '请选择', node('cascader', { source: staticSource([]) })),
  'upload': field('upload', 'file', '上传', undefined, node('upload', { props: { listType: 'picture' } })),

  'button': display('button', '按钮', node('button', { label: '按钮', hideLabel: true, props: { variant: 'primary', shape: 'square', size: 'medium', status: 'normal' } })),
  'typography': display('typography', '文本', node('typography', { label: '文本', hideLabel: true, props: { variant: 'primary' } })),
  'divider': display('divider', '分割线', node('divider', { label: '分割线', hideLabel: true, props: { orientation: 'center', lineType: 'solid' } })),

  'grid': layout('grid', '栅格', () => ({
    type: 'grid',
    props: { gutter: 16, align: 'stretch', justify: 'start' },
    regions: [
      { id: '', span: 12, nodes: [] },
      { id: '', span: 12, nodes: [] },
    ],
  })),
  'tab': layout('tab', '标签页', () => ({
    type: 'tab',
    regions: [
      { id: '', label: 'Tab 1', nodes: [] },
      { id: '', label: 'Tab 2', nodes: [] },
    ],
  })),
}

export const builtinTypeNames = Object.keys(builtinTypes)

export function isBuiltinType(type: string): boolean {
  return Object.prototype.hasOwnProperty.call(builtinTypes, type)
}
