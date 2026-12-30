import { describe, expect, it } from 'vitest'
import { builtinTypes } from '@tim-form/form-builder-vue'
import { IconCalendar, IconEdit, IconNav } from '@arco-design/web-vue/es/icon/index.js'
import { widgetIcon } from './widget-icons.js'

describe('widgetIcon', () => {
  it('内置类型全部显式映射(不走兜底)', () => {
    for (const type of Object.keys(builtinTypes)) {
      expect(widgetIcon(type), `类型 ${type} 缺图标映射`).not.toBe(IconNav)
    }
  })
  it('抽查映射正确', () => {
    expect(widgetIcon('input')).toBe(IconEdit)
    expect(widgetIcon('date-picker')).toBe(IconCalendar)
  })
  it('未知类型回落 IconNav', () => {
    expect(widgetIcon('not-exist')).toBe(IconNav)
  })
})
