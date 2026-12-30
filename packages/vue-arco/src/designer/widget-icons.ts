import type { Component } from 'vue'
import {
  IconAlignLeft,
  IconApps,
  IconCalendar,
  IconCheckSquare,
  IconEdit,
  IconFormula,
  IconH1,
  IconLaunch,
  IconLayout,
  IconList,
  IconMindMapping,
  IconMinus,
  IconNav,
  IconRecord,
  IconSound,
  IconStar,
  IconSwap,
  IconTag,
  IconUpload,
} from '@arco-design/web-vue/es/icon/index.js'

/**
 * 控件面板图标映射:内置类型 → Arco 图标组件。
 * 显式写死映射,未注册的类型回落 IconNav(自定义控件兜底)。
 */
const widgetIcons: Record<string, Component> = {
  grid: IconApps,
  tab: IconLayout,
  input: IconEdit,
  textarea: IconAlignLeft,
  'input-number': IconFormula,
  'input-tag': IconTag,
  select: IconList,
  radio: IconRecord,
  checkbox: IconCheckSquare,
  switch: IconSwap,
  rate: IconStar,
  slider: IconSound,
  'date-picker': IconCalendar,
  cascader: IconMindMapping,
  upload: IconUpload,
  button: IconLaunch,
  typography: IconH1,
  divider: IconMinus,
}

export function widgetIcon(type: string): Component {
  return widgetIcons[type] ?? IconNav
}
