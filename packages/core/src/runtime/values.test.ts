import { describe, expect, it } from 'vitest'
import { resolveEffectiveRules, validateFieldValue, validateValues } from './values.js'
import type { FieldNode } from '../schema/types.js'
import { ValidationCode } from '../schema/issues.js'

const field = (extra: Partial<FieldNode> = {}): FieldNode =>
  ({ kind: 'field', id: 'a', type: 'input', label: '字段A', ...extra } as FieldNode)

describe('resolveEffectiveRules（B8 重复必填修复）', () => {
  it('required 标志生成隐含必填且排在最前', () => {
    const rules = resolveEffectiveRules(field({ required: true, rules: [{ type: 'email', message: '邮箱格式不正确' }] }))
    expect(rules).toHaveLength(2)
    expect(rules[0]).toMatchObject({ required: true })
    expect(rules[1]).toMatchObject({ type: 'email' })
  })

  it('显式 required 规则存在时不再生成隐含必填（B8）', () => {
    const rules = resolveEffectiveRules(field({ required: true, rules: [{ required: true, message: '自定义必填' }] }))
    expect(rules).toHaveLength(1)
    expect(rules[0]?.message).toBe('自定义必填')
  })
})

describe('validateValues 校验语义', () => {
  it('空值触发必填；false/0 视为有值', async () => {
    const node = field({ required: true, type: 'switch' })
    expect((await validateValues([node], { a: '' }))[0]?.code).toBe(ValidationCode.Required)
    expect((await validateValues([node], { a: null }))[0]?.code).toBe(ValidationCode.Required)
    expect(await validateValues([node], { a: false })).toEqual([])
    expect(await validateValues([node], { a: 0 })).toEqual([])
  })

  it('隐藏字段跳过校验', async () => {
    const node = field({ required: true, hidden: true })
    expect(await validateValues([node], {})).toEqual([])
  })

  it('类型与范围：email 不合法报 type，min/max 分别约束', async () => {
    const email = field({ rules: [{ type: 'email', message: '邮箱格式不正确' }] })
    expect((await validateFieldValue(email, { a: 'not-email' }))[0]?.code).toBe(ValidationCode.Type)
    const ranged = field({ rules: [{ min: 2, max: 4 }] })
    expect((await validateFieldValue(ranged, { a: 'ab' })).length).toBe(0)
    expect((await validateFieldValue(ranged, { a: 'a' }))[0]?.code).toBe(ValidationCode.Min)
    expect((await validateFieldValue(ranged, { a: 'abcde' }))[0]?.code).toBe(ValidationCode.Max)
  })

  it('禁用字段保留值并参与校验（与隐藏字段的跳过语义不同）', async () => {
    const node = field({ required: true, disabled: true })
    expect((await validateValues([node], {}))[0]?.code).toBe(ValidationCode.Required)
  })
})

describe('自定义校验器（validatorId）', () => {
  const node = field({ rules: [{ validatorId: 'host.name' }] })

  it('注册校验器返回消息报 Custom，返回空通过', async () => {
    const duplicate: Record<string, string> = { taken: '名称已存在' }
    const validators = { 'host.name': async (value: unknown) => duplicate[String(value)] }
    expect((await validateFieldValue(node, { a: 'taken' }, { validators }))[0]).toMatchObject({ code: ValidationCode.Custom, message: '名称已存在' })
    expect(await validateFieldValue(node, { a: 'free' }, { validators })).toEqual([])
  })

  it('校验器可读取整表值做跨字段判断', async () => {
    const validators = {
      'host.name': (_: unknown, values: Record<string, unknown>) =>
        values['pwd'] === values['confirm'] ? undefined : '两次输入不一致',
    }
    const confirm = field({ id: 'confirm', rules: [{ validatorId: 'host.name' }] }) as FieldNode
    expect((await validateFieldValue(confirm, { pwd: 'x', confirm: 'y' }, { validators }))[0]?.message).toBe('两次输入不一致')
    expect(await validateFieldValue(confirm, { pwd: 'x', confirm: 'x' }, { validators })).toEqual([])
  })

  it('未注册的校验器报 ValidatorMissing（配置错误）', async () => {
    expect((await validateFieldValue(node, { a: 'x' }))[0]).toMatchObject({ code: ValidationCode.ValidatorMissing })
  })

  it('校验器抛错向外抛出并附带 fieldId', async () => {
    const validators = { 'host.name': async () => { throw new Error('依赖服务不可用') } }
    await expect(validateFieldValue(node, { a: 'x' }, { validators })).rejects.toMatchObject({ fieldId: 'a', message: '依赖服务不可用' })
  })
})

describe('validateFieldValue 触发时机过滤（blur 校验链）', () => {
  it('change-only 规则在 blur 时机不执行', async () => {
    const node = field({ rules: [{ type: 'email', trigger: ['change'], message: '邮箱格式不正确' }] })
    expect(await validateFieldValue(node, { a: 'not-email' }, { trigger: 'blur' })).toEqual([])
  })

  it('blur 规则与缺省时机规则在 blur 时机执行', async () => {
    const node = field({
      required: true,
      rules: [{ type: 'email', trigger: ['blur'], message: '邮箱格式不正确' }],
    })
    const issues = await validateFieldValue(node, { a: '' }, { trigger: 'blur' })
    expect(issues.map((i) => i.code)).toEqual([ValidationCode.Required, ValidationCode.Type])
  })

  it('不传 trigger 执行全部规则（提交语义）', async () => {
    const node = field({
      required: true,
      rules: [{ type: 'email', trigger: ['change'], message: '邮箱格式不正确' }],
    })
    const issues = await validateFieldValue(node, { a: '' })
    expect(issues.map((i) => i.code)).toEqual([ValidationCode.Required, ValidationCode.Type])
  })
})
