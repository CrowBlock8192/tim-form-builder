import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import type { FormSchema, SchemaIssue } from '@tim-form/form-builder-vue'
import FormDesigner from './FormDesigner.vue'

const UNKNOWN_NAMESPACE = 'schema.extension.unknownNamespace'

const schemaWithNs = (extensions: Record<string, unknown>): FormSchema =>
  ({
    schemaVersion: 1,
    form: { layout: 'vertical' },
    nodes: [{ kind: 'field', id: 'n1', type: 'radio', extensions }],
  }) as unknown as FormSchema

const mountDesigner = (schema: FormSchema) => mount(FormDesigner, { props: { schema } })
const lastIssues = (wrapper: ReturnType<typeof mountDesigner>): SchemaIssue[] => {
  const emitted = wrapper.emitted('issues-change')
  return (emitted?.[emitted.length - 1]?.[0] ?? []) as SchemaIssue[]
}
const unknownNsPaths = (issues: SchemaIssue[]) =>
  issues.filter((i) => i.code === UNKNOWN_NAMESPACE).map((i) => i.path)

describe('FormDesigner 结构校验', () => {
  it('设计器写入的 dataSourceMode 命名空间不告警', async () => {
    const wrapper = mountDesigner(schemaWithNs({ dataSourceMode: 'json' }))
    await nextTick()
    expect(unknownNsPaths(lastIssues(wrapper))).toEqual([])
  })

  it('未声明的命名空间仍告警', async () => {
    const wrapper = mountDesigner(schemaWithNs({ other: {} }))
    await nextTick()
    expect(unknownNsPaths(lastIssues(wrapper))).toEqual(['/nodes/0/extensions/other'])
  })
})
