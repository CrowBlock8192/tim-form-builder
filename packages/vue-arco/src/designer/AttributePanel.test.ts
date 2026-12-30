import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { builtinTypes, rendererKey, type FormNode, type FormSchema, type RendererContext } from '@tim-form/form-builder-vue'
import AttributePanel from './AttributePanel.vue'
import { designerCanvasKey, type DesignerCanvasContext } from './context.js'

const schema = {
  schemaVersion: 1 as const,
  form: { layout: 'vertical', size: 'medium', labelAlign: 'left' },
  nodes: [{ id: 'f1', kind: 'field', type: 'input', label: '输入框' } as FormNode],
} as FormSchema

const mountPanel = async () => {
  const selectedId = ref<string | null>(null)
  const ctx = {
    selectedId,
    select: vi.fn(),
    copyNode: vi.fn(),
    removeNode: vi.fn(),
    insertIntoList: vi.fn(),
    removeFromList: vi.fn(),
    moveInList: vi.fn(),
    patchNode: vi.fn(),
    updateFormConfig: vi.fn(),
    readonly: ref(false),
  } as DesignerCanvasContext
  const wrapper = mount(AttributePanel, {
    props: { schema },
    // FormDesigner 实际同时提供 rendererKey 与 designerCanvasKey;面板路径只消费 metas
    global: {
      provide: {
        [designerCanvasKey as symbol]: ctx,
        [rendererKey as symbol]: { metas: builtinTypes } as RendererContext,
      },
    },
  })
  // Arco Tabs 在 pane 注册后的下一个 tick 才渲染页签头
  await nextTick()
  return { wrapper: wrapper as VueWrapper, selectedId }
}

const findTab = (wrapper: VueWrapper, title: string) =>
  wrapper.findAll('.arco-tabs-tab').find((tab) => tab.text().includes(title))

const isActive = (tab: { classes(): string[] } | undefined) =>
  tab?.classes().some((c) => c.includes('active')) ?? false

describe('AttributePanel 页签', () => {
  it('初始无选中激活表单设置', async () => {
    const { wrapper } = await mountPanel()
    expect(findTab(wrapper, '组件设置')).toBeDefined()
    expect(findTab(wrapper, '表单设置')).toBeDefined()
    expect(isActive(findTab(wrapper, '表单设置'))).toBe(true)
    expect(isActive(findTab(wrapper, '组件设置'))).toBe(false)
  })

  it('选中节点自动切到组件设置', async () => {
    const { wrapper, selectedId } = await mountPanel()
    selectedId.value = 'f1'
    await nextTick()
    expect(isActive(findTab(wrapper, '组件设置'))).toBe(true)
    expect(wrapper.text()).toContain('组件类型')
  })

  it('取消选中回到表单设置', async () => {
    const { wrapper, selectedId } = await mountPanel()
    selectedId.value = 'f1'
    await nextTick()
    selectedId.value = null
    await nextTick()
    expect(isActive(findTab(wrapper, '表单设置'))).toBe(true)
  })

  it('手动切回表单设置后再选中节点强制回组件设置', async () => {
    const { wrapper, selectedId } = await mountPanel()
    selectedId.value = 'f1'
    await nextTick()
    await findTab(wrapper, '表单设置')!.trigger('click')
    expect(isActive(findTab(wrapper, '表单设置'))).toBe(true)
    // 真实选择事件:selectedId 值变化(null → 'f1'),同值赋值不会触发 watch
    selectedId.value = null
    await nextTick()
    selectedId.value = 'f1'
    await nextTick()
    expect(isActive(findTab(wrapper, '组件设置'))).toBe(true)
  })
})
