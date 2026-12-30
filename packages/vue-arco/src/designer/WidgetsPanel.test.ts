import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { FormSchema } from '@tim-form/form-builder-vue'
import WidgetsPanel from './WidgetsPanel.vue'

const schema = { schemaVersion: 1 as const, form: { layout: 'vertical', size: 'medium', labelAlign: 'left' }, nodes: [] } as FormSchema

const mountPanel = () => mount(WidgetsPanel, { props: { schema } })

describe('WidgetsPanel', () => {
  it('渲染 18 个带图标的控件卡片', () => {
    const wrapper = mountPanel()
    const chips = wrapper.findAll('.fb-widget-chip')
    expect(chips.length).toBe(18)
    expect(chips[0]!.find('svg').exists()).toBe(true)
  })

  it('点击分组标题切换折叠与展开', async () => {
    const wrapper = mountPanel()
    const title = wrapper.findAll('.fb-widgets-panel__group-title')[0]!
    await title.trigger('click')
    expect((wrapper.findAll('.fb-widgets-panel__items')[0]!.element as HTMLElement).style.display).toBe('none')
    await title.trigger('click')
    expect((wrapper.findAll('.fb-widgets-panel__items')[0]!.element as HTMLElement).style.display).not.toBe('none')
  })

  it('折叠分组后其余 chip 仍在可拖拽容器内', async () => {
    const wrapper = mountPanel()
    await wrapper.findAll('.fb-widgets-panel__group-title')[0]!.trigger('click')
    const visibleChips = wrapper.findAll('.fb-widget-chip').filter((chip) => {
      const items = chip.element.closest('.fb-widgets-panel__items')
      return items !== null && (items as HTMLElement).style.display !== 'none'
    })
    expect(visibleChips.length).toBe(16)
  })
})
