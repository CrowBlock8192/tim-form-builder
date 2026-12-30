import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import type { FormSchema } from '@tim-form/form-builder-vue'
import Toolbar from './DesignToolbar.vue'

const schema = { schemaVersion: 1 as const, form: { layout: 'vertical', size: 'medium', labelAlign: 'left' }, nodes: [] } as FormSchema

const mountToolbar = (undo = vi.fn()) =>
  mount(Toolbar, {
    props: {
      schema,
      device: 'desktop',
      handle: {
        getSchema: () => schema,
        validateSchema: () => [],
        importSchema: () => ({ ok: true, issues: [] }),
        undo,
        redo: vi.fn(),
      },
    },
  })

describe('Toolbar', () => {
  it('设备切换为图标按钮且桌面默认激活', async () => {
    const wrapper = mountToolbar()
    const buttons = wrapper.findAll('.fb-design-toolbar__icon-btn')
    expect(buttons.length).toBe(2)
    expect(buttons[0]!.classes()).toContain('is-active')
    await buttons[1]!.trigger('click')
    expect(wrapper.emitted('update:device')).toEqual([['mobile']])
  })

  it('点击撤销调用 handle.undo', async () => {
    const undo = vi.fn()
    const wrapper = mountToolbar(undo)
    const btn = wrapper.find('button[title="撤销"]')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    expect(undo).toHaveBeenCalledTimes(1)
  })

  it('点击预览打开预览弹窗', async () => {
    const wrapper = mountToolbar()
    const btn = wrapper.findAll('button').find((b) => b.text().includes('预览'))
    expect(btn).toBeDefined()
    await btn!.trigger('click')
    await nextTick()
    expect(document.body.textContent).toContain('表单预览')
  })
})
