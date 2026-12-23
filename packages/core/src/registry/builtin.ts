import type { DataSourceOption, FieldNode, FormNode, WidgetTypeMeta } from '../schema/types.js'

/**
 * 首发 18 类内置节点的协议元数据。
 * 规范：docs/analyze/form-builder-schema-spec.md §3。默认 props 来自旧设计器 widget.config.js 与审计决议。
 */

const field = (
  type: string,
  valueType: WidgetTypeMeta['valueType'],
  defaultNode?: () => Partial<FormNode>,
): WidgetTypeMeta => ({ type, kind: 'field', category: 'field', valueType, defaultNode })

const display = (type: string, defaultNode?: () => Partial<FormNode>): WidgetTypeMeta => ({
  type,
  kind: 'display',
  category: 'display',
  valueType: 'none',
  defaultNode,
})

const layout = (type: string, defaultNode?: () => Partial<FormNode>): WidgetTypeMeta => ({
  type,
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
  'input': field('input', 'string'),
  'textarea': field('textarea', 'string'),
  'input-number': field('input-number', 'number'),
  'input-tag': field('input-tag', 'array'),
  'select': field('select', 'string', node('select', { source: staticSource(defaultOptions('下拉选项')) })),
  'radio': field('radio', 'string', node('radio', { source: staticSource(defaultOptions('单选项')) })),
  'checkbox': field('checkbox', 'array', node('checkbox', { source: staticSource(defaultOptions('多选项')) })),
  'switch': field('switch', 'boolean'),
  'rate': field('rate', 'number'),
  'slider': field('slider', 'number'),
  'date-picker': field('date-picker', 'number'),
  'cascader': field('cascader', 'string', node('cascader', { source: staticSource([]) })),
  'upload': field('upload', 'file', node('upload', { props: { listType: 'picture' } })),

  'button': display('button', node('button', { hideLabel: true, props: { variant: 'primary', shape: 'square', size: 'medium', status: 'normal' } })),
  'typography': display('typography', node('typography', { label: '文本', hideLabel: true, props: { variant: 'primary' } })),
  'divider': display('divider', node('divider', { label: '分割线', hideLabel: true, props: { orientation: 'center', lineType: 'solid' } })),

  'grid': layout('grid', () => ({
    type: 'grid',
    props: { gutter: 16, align: 'stretch', justify: 'start' },
    regions: [
      { id: '', span: 12, nodes: [] },
      { id: '', span: 12, nodes: [] },
    ],
  })),
  'tab': layout('tab', () => ({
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
