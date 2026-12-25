import { describe, expect, it } from 'vitest'
import { validateSchema } from './validate.js'
import { SchemaIssueCode } from './issues.js'
import type { SchemaIssue } from './types.js'

const field = (id: string, extra: Record<string, unknown> = {}): Record<string, unknown> =>
  ({ kind: 'field', id, type: 'input', ...extra })

const schema = (nodes: unknown[], form: Record<string, unknown> = { layout: 'vertical' }): unknown =>
  ({ schemaVersion: 1, form, nodes })

const codes = (issues: SchemaIssue[]) => issues.map((i) => i.code)

describe('版本拒绝', () => {
  it('schemaVersion 非 1 拒绝（含缺失与高版本）', () => {
    expect(codes(validateSchema({ schemaVersion: 2, form: {}, nodes: [] }))).toEqual([SchemaIssueCode.VersionUnsupported])
    expect(codes(validateSchema({ form: { layout: 'vertical' }, nodes: [] }))).toEqual([SchemaIssueCode.VersionUnsupported])
  })

  it('输入不是 JSON 对象直接拒绝', () => {
    expect(validateSchema(null)[0]?.code).toBe(SchemaIssueCode.VersionUnsupported)
    expect(validateSchema([field('a')])[0]?.code).toBe(SchemaIssueCode.VersionUnsupported)
  })
})

describe('节点 id 与类型', () => {
  it('重复 id 报 NodeDuplicateId，路径指向后出现者（含嵌套区域）', () => {
    const grid = {
      kind: 'layout', id: 'g1', type: 'grid',
      regions: [{ id: 'g1-r0', span: 12, nodes: [field('a')] }, { id: 'g1-r1', span: 12, nodes: [field('a')] }],
    }
    const issues = validateSchema(schema([field('a'), grid]))
    expect(codes(issues)).toContain(SchemaIssueCode.NodeDuplicateId)
    const dup = issues.find((i) => i.code === SchemaIssueCode.NodeDuplicateId)
    expect(dup?.path).toBe('/nodes/1/regions/0/nodes/0/id')
  })

  it('区域 id 重复同样报 NodeDuplicateId', () => {
    const grid = {
      kind: 'layout', id: 'g1', type: 'grid',
      regions: [{ id: 'same', span: 12, nodes: [] }, { id: 'same', span: 12, nodes: [] }],
    }
    const issues = validateSchema(schema([grid]))
    expect(codes(issues)).toContain(SchemaIssueCode.NodeDuplicateId)
  })

  it('非法 id 字符报 NodeInvalidId', () => {
    const issues = validateSchema(schema([{ kind: 'field', id: '1bad id', type: 'input' }]))
    expect(codes(issues)).toContain(SchemaIssueCode.NodeInvalidId)
  })

  it('未知类型默认 error，可通过 unknownTypeSeverity 降为 warning（设计器占位场景）', () => {
    const nodes = [{ kind: 'field', id: 'x', type: 'nope' }]
    expect(validateSchema(schema(nodes))[0]).toMatchObject({ severity: 'error', code: SchemaIssueCode.NodeUnknownType })
    expect(validateSchema(schema(nodes), { unknownTypeSeverity: 'warning' })[0]?.severity).toBe('warning')
  })

  it('kind 与注册表不符报 error', () => {
    const issues = validateSchema(schema([{ kind: 'layout', id: 'x', type: 'input' }]))
    expect(codes(issues)).toContain(SchemaIssueCode.NodeInvalid)
  })
})

describe('默认值与字段属性', () => {
  it('defaultValue 不可 JSON 序列化（NaN）报 NodeInvalid', () => {
    const issues = validateSchema(schema([field('a', { defaultValue: Number.NaN })]))
    expect(codes(issues)).toContain(SchemaIssueCode.NodeInvalid)
  })

  it('required/disabled/hidden 非布尔报 NodeInvalid', () => {
    const issues = validateSchema(schema([field('a', { required: 'yes' })]))
    expect(codes(issues)).toContain(SchemaIssueCode.NodeInvalid)
  })
})

describe('规则配置', () => {
  it('非法 type / trigger / validatorId / min 分别报 RuleInvalid', () => {
    const rules = [
      { type: 'phone' },
      { trigger: ['focus'] },
      { validatorId: '1abc' },
      { min: '2' },
    ]
    const issues = validateSchema(schema([field('a', { rules })]))
    const ruleIssues = issues.filter((i) => i.code === SchemaIssueCode.RuleInvalid)
    expect(ruleIssues).toHaveLength(4)
    expect(ruleIssues.map((i) => i.path)).toEqual([
      '/nodes/0/rules/0/type', '/nodes/0/rules/1/trigger', '/nodes/0/rules/2/validatorId', '/nodes/0/rules/3/min',
    ])
  })

  it('合法规则不报错', () => {
    const rules = [{ type: 'email', trigger: ['blur'], message: '邮箱格式不正确' }, { validatorId: 'host.check' }]
    expect(validateSchema(schema([field('a', { rules })]))).toEqual([])
  })
})

describe('布局约束', () => {
  const grid = (regions: Record<string, unknown>[], id = 'g'): Record<string, unknown> =>
    ({ kind: 'layout', id, type: 'grid', regions })

  it('grid span 越界报 LayoutInvalidSpan，行和超 24 报 warning', () => {
    const issues = validateSchema(schema([grid([
      { id: 'r1', span: 0, nodes: [] },
      { id: 'r2', span: 25, nodes: [] },
      { id: 'r3', span: 12, nodes: [] },
      { id: 'r4', span: 12, nodes: [] },
      { id: 'r5', span: 12, nodes: [] },
    ])]))
    expect(codes(issues)).toContain(SchemaIssueCode.LayoutInvalidSpan)
    expect(codes(issues)).toContain(SchemaIssueCode.LayoutSpanSum)
  })

  it('嵌套深度超过 maxDepth 报 LayoutTooDeep', () => {
    const leaf = grid([{ id: 'leaf-r', span: 24, nodes: [] }])
    let deep: Record<string, unknown> = leaf
    for (let i = 0; i < 5; i++) {
      deep = grid([{ id: `r${i}`, span: 24, nodes: [deep] }], `g${i}`)
    }
    const issues = validateSchema(schema([deep]))
    expect(codes(issues)).toContain(SchemaIssueCode.LayoutTooDeep)
  })
})

describe('扩展命名空间与能力诊断', () => {
  it('未声明的扩展命名空间报 warning，legacy 与 business: 豁免', () => {
    const nodes = [field('a', { extensions: { arco: {}, legacy: { x: 1 }, 'business:biz': {} } })]
    const issues = validateSchema(schema(nodes))
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ severity: 'warning', code: SchemaIssueCode.ExtensionUnknownNamespace, path: '/nodes/0/extensions/arco' })
    expect(validateSchema(schema(nodes), { declaredNamespaces: ['arco'] })).toEqual([])
  })

  it('联动/动态数据源在执行器未启用时报 warning，启用后不报', () => {
    const nodes = [field('a', {
      reactions: [{ watch: ['b'], actions: [] }],
      source: { kind: 'provider', providerId: 'p1' },
    }), field('b')]
    const issues = validateSchema(schema(nodes))
    expect(issues.filter((i) => i.code === SchemaIssueCode.CapabilityReactionsDisabled)).toHaveLength(2)
    expect(validateSchema(schema(nodes), { reactionsEnabled: true })).toEqual([])
  })
})

describe('禁止内容扫描', () => {
  it('凭证键名与危险键名报 ForbiddenContent', () => {
    const issues = validateSchema(schema([field('a', { props: { password: 'x' } })]))
    expect(codes(issues)).toContain(SchemaIssueCode.ForbiddenContent)
    const proto = JSON.parse('{"schemaVersion":1,"form":{"layout":"vertical"},"nodes":[{"kind":"field","id":"a","type":"input","props":{"constructor":{}}}]}')
    expect(codes(validateSchema(proto))).toContain(SchemaIssueCode.ForbiddenContent)
  })

  it('props 中的脚本样字符串报 ForbiddenContent；extensions.legacy 中的凭证键豁免', () => {
    const issues = validateSchema(schema([field('a', { props: { placeholder: '() => void' } })]))
    expect(codes(issues)).toContain(SchemaIssueCode.ForbiddenContent)
    const legacy = validateSchema(schema([field('a', { extensions: { legacy: { uploadToken: 'x' } } })]))
    expect(codes(legacy)).not.toContain(SchemaIssueCode.ForbiddenContent)
  })
})

describe('form 配置', () => {
  it('layout 非法报 ConfigInvalid', () => {
    const issues = validateSchema({ schemaVersion: 1, form: { layout: 'grid' }, nodes: [] })
    expect(codes(issues)).toContain(SchemaIssueCode.ConfigInvalid)
  })

  it('合法最小 Schema 通过且无告警', () => {
    expect(validateSchema(schema([field('a')]))).toEqual([])
  })
})

describe('上传数字属性', () => {
  it('limit/maxSizeMb/maxConcurrent 非数字报 ConfigInvalid', () => {
    const issues = validateSchema(schema([{ kind: 'field', id: 'f', type: 'upload', props: { maxSizeMb: '10', limit: true } }]))
    expect(issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)).toHaveLength(2)
  })

  it('合法数字通过', () => {
    expect(validateSchema(schema([{ kind: 'field', id: 'f', type: 'upload', props: { limit: 3, maxSizeMb: 10, maxConcurrent: 2 } }]))).toEqual([])
  })
})

describe('联动配置检查', () => {
  it('watch 空数组 / 元素非字符串报 ConfigInvalid', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: [], actions: [] }] }),
      field('b', { reactions: [{ watch: ['ok', 1], actions: [] }] }),
    ]))
    expect(issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)).toHaveLength(2)
  })

  it('target / watch 引用不存在的字段报 error，path 指向违规元素', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['ghost'], actions: [{ target: 'ghost2', kind: 'setValue', value: 1 }] }] }),
    ]))
    const invalid = issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)
    expect(invalid.map((i) => i.path)).toEqual(['/nodes/0/reactions/0/watch/0', '/nodes/0/reactions/0/actions/0/target'])
  })

  it('when.field 不在 watch 中报 error', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], when: { field: 'c', op: 'eq', value: 1 }, actions: [] }] }),
    ]))
    expect(issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)[0]).toMatchObject({ path: '/nodes/0/reactions/0/when' })
  })

  it('reloadOptions 缺 providerId 报 error', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], actions: [{ target: 'a', kind: 'reloadOptions' }] }] }),
    ]))
    expect(codes(issues)).toContain(SchemaIssueCode.ConfigInvalid)
  })

  it('动作缺少有效 target 报 error，path 指向该 target', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], actions: [{ kind: 'setValue', value: 1 }] }] }),
      field('b'),
    ]))
    expect(issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid).map((i) => i.path)).toEqual(['/nodes/0/reactions/0/actions/0/target'])
  })

  it('依赖环报 error，path 指向环上第一个 reaction', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], actions: [{ target: 'a', kind: 'setValue', value: 1 }] }] }),
      field('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setValue', value: 2 }] }] }),
    ]))
    const cycle = issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid && i.message.includes('循环'))
    expect(cycle).toHaveLength(1)
    expect(cycle[0]?.path).toBe('/nodes/0/reactions/0')
  })

  it('setVisible/setDisabled 不参与环检测', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [{ watch: ['b'], actions: [{ target: 'a', kind: 'setVisible', value: false }] }] }),
      field('b', { reactions: [{ watch: ['a'], actions: [{ target: 'b', kind: 'setVisible', value: false }] }] }),
    ]))
    expect(issues.filter((i) => i.message.includes('循环'))).toHaveLength(0)
  })

  it('同一 target 不同常量 setValue 报冲突（相同常量不报）', () => {
    const issues = validateSchema(schema([
      field('a', { reactions: [
        { watch: ['b'], actions: [{ target: 'c', kind: 'setValue', value: 1 }] },
        { watch: ['b'], when: { field: 'b', op: 'eq', value: 2 }, actions: [{ target: 'c', kind: 'setValue', value: 2 }] },
      ] }),
      field('b'),
      field('c'),
    ]))
    const conflict = issues.filter((i) => i.code === SchemaIssueCode.ConfigInvalid && i.message.includes('冲突'))
    expect(conflict).toHaveLength(1)
    expect(conflict[0]?.path).toBe('/nodes/0/reactions/1/actions/0')
    expect(validateSchema(schema([
      field('a', { reactions: [
        { watch: ['b'], actions: [{ target: 'c', kind: 'setValue', value: 1 }] },
        { watch: ['b'], actions: [{ target: 'c', kind: 'setValue', value: 1 }] },
      ] }),
      field('b'),
      field('c'),
    ])).some((i) => i.message.includes('冲突'))).toBe(false)
  })

  it('检查不受 reactionsEnabled 影响（缺省与 true 均报，能力警告独立并存）', () => {
    const nodes = [field('a', { reactions: [{ watch: ['ghost'], actions: [] }] })]
    expect(validateSchema(schema(nodes), { reactionsEnabled: true }).filter((i) => i.code === SchemaIssueCode.ConfigInvalid)).toHaveLength(1)
    const bare = validateSchema(schema(nodes))
    expect(bare.filter((i) => i.code === SchemaIssueCode.ConfigInvalid)).toHaveLength(1)
    expect(bare.some((i) => i.code === SchemaIssueCode.CapabilityReactionsDisabled)).toBe(true)
  })
})
