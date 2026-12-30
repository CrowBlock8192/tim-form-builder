import { effectScope, getCurrentScope, onScopeDispose, ref, watch, type Ref } from 'vue'
import {
  collectFields,
  type Condition,
  type DataSourceOption,
  type DataSourceSpec,
  type FormSchema,
  type FormServices,
  type FormValues,
  type ValueChangeReason,
} from '@tim-form/form-builder-core'
import type { FieldOptionsRuntime } from './context.js'

/**
 * 联动执行器（reactions 运行时）：deep watch 值存储触发轮次循环（上限 8 轮），
 * 显隐/禁用每轮从激活联动全量重算，赋值沿变化键传播直至收敛；
 * provider 调用集中编排（序号 + AbortController + 失效清理），视图经 fieldOptions 只读消费。
 */
export interface ReactionRuntimeOptions {
  /** Schema 取值函数（Schema 替换时经调用方 watch 触发 reset 重建）。 */
  schema: () => FormSchema
  /** 响应式值存储（渲染器 `store`，deep watch 触发轮次）。 */
  values: FormValues
  /** 渲染器 `setValue`（执行器写值唯一通道，reason 固定 `'linkage'`）。 */
  setValue: (id: string, value: unknown, reason?: ValueChangeReason) => void
  /** 宿主服务（provider 表）。 */
  services: FormServices
  /** 轮次上限，缺省 8。 */
  maxRounds?: number
}

export interface ReactionRuntime {
  /** 激活的 setVisible(false) 目标集合（hide-wins；视图/NodeView 只读）。 */
  reactionHidden: Ref<Set<string>>
  /** 激活的 setDisabled(true) 目标集合（disable-wins；视图只读）。 */
  reactionDisabled: Ref<Set<string>>
  /** provider 源字段选项表（含隐藏字段，挂载即载）。 */
  fieldOptions: Record<string, FieldOptionsRuntime>
  /** Schema 替换时调用：abort 在飞请求、补建表项、重跑初载与一轮。 */
  reset(): void
  /** 卸载时调用：abort 全部在飞请求并停止 watch。 */
  stop(): void
}

/** 叶子判空与 `required` 同语义：undefined/null/''/[] 为空，false/0 有值（core 内部函数不导出，本地实现）。 */
const isEmptyValue = (value: unknown): boolean =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)

/** 条件求值：eq/ne 严格相等比较；in 为 value 数组 includes；empty 见判空语义；all/any 递归。 */
export function evalCondition(cond: Condition, values: FormValues): boolean {
  if ('all' in cond) return cond.all.every((sub) => evalCondition(sub, values))
  if ('any' in cond) return cond.any.some((sub) => evalCondition(sub, values))
  const current = values[cond.field]
  switch (cond.op) {
    case 'eq':
      return current === cond.value
    case 'ne':
      return current !== cond.value
    case 'in':
      return Array.isArray(cond.value) && (cond.value as readonly unknown[]).includes(current)
    case 'empty':
      return isEmptyValue(current)
  }
}

export function useReactions(options: ReactionRuntimeOptions): ReactionRuntime {
  const max = options.maxRounds ?? 8
  const reactionHidden = ref(new Set<string>())
  const reactionDisabled = ref(new Set<string>())
  const fieldOptions: Record<string, FieldOptionsRuntime> = {}
  /** 每字段请求序号（stale 守卫）与在飞请求（abort 管理）。 */
  const seq: Record<string, number> = {}
  const inflight = new Map<string, AbortController>()
  /** 含 reloadOptions 的 reaction 激活态（key = `${fieldId}:${index}`）；构造/reset 时全真，避免 init 轮「新建激」与初载双发。 */
  const prevActive = new Set<string>()

  /** 补建 provider 字段表项（含隐藏字段；已存在 entry 保持对象身份，Schema 替换只补新）。 */
  const ensureEntries = (): void => {
    for (const node of collectFields(options.schema().nodes)) {
      if (node.source?.kind !== 'provider') continue
      if (!fieldOptions[node.id]) {
        fieldOptions[node.id] = {
          options: ref<DataSourceOption[]>([]),
          loading: ref(false),
          error: ref<string | undefined>(undefined),
        }
      }
    }
  }

  /** 合法值集：DataSourceOption 树含 children 递归，值按严格相等。 */
  const collectLegalValues = (opts: DataSourceOption[], acc: Set<unknown>): void => {
    for (const opt of opts) {
      acc.add(opt.value)
      if (opt.children?.length) collectLegalValues(opt.children, acc)
    }
  }

  /** 失效清理：数组值（multiple/checkbox/级联路径）逐项过滤保留合法项（长度变化才写）；标量值不在合法集 → setValue(undefined, linkage)（渲染器删键）。 */
  const cleanupInvalid = (fieldId: string, next: DataSourceOption[]): void => {
    const legal = new Set<unknown>()
    collectLegalValues(next, legal)
    const current = options.values[fieldId]
    if (Array.isArray(current)) {
      const filtered = current.filter((v) => legal.has(v))
      if (filtered.length !== current.length) options.setValue(fieldId, filtered, 'linkage')
      return
    }
    if (!isEmptyValue(current) && !legal.has(current)) options.setValue(fieldId, undefined, 'linkage')
  }

  /** 统一请求管线（初载与 reload 共用）：序号守卫丢弃过期响应；失败保留上次有效选项并记 error。 */
  const load = async (fieldId: string, spec: DataSourceSpec): Promise<void> => {
    const entry = fieldOptions[fieldId]
    if (!entry) return
    const providerId = spec.providerId ?? ''
    const provider = providerId === '' ? undefined : options.services.providers?.[providerId]
    if (!provider) {
      entry.error.value = `provider "${providerId}" 未注册`
      console.warn(`[form-builder] ${entry.error.value}`)
      return
    }
    const n = (seq[fieldId] ?? 0) + 1
    seq[fieldId] = n
    const controller = new AbortController()
    inflight.set(fieldId, controller)
    entry.loading.value = true
    entry.error.value = undefined
    try {
      // JSON 快照：提供器接收当前值快照，防执行器写历史引用
      const res = await provider(spec.params ?? {}, JSON.parse(JSON.stringify(options.values)) as FormValues, controller.signal)
      if (seq[fieldId] !== n || controller.signal.aborted) return // 过期或已 abort（stop/reset）：不落表、不清理
      entry.options.value = Array.isArray(res) ? (res as unknown as DataSourceOption[]) : []
      cleanupInvalid(fieldId, entry.options.value)
    } catch {
      if (seq[fieldId] !== n || controller.signal.aborted) return // 过期失败与主动 abort 同样静默（不误报「调用失败」）
      entry.error.value = `provider "${providerId}" 调用失败`
      console.warn(`[form-builder] ${entry.error.value}`)
    } finally {
      if (seq[fieldId] === n) {
        entry.loading.value = false
        if (inflight.get(fieldId) === controller) inflight.delete(fieldId)
      }
    }
  }

  /** reload 执行：providerId 来自动作自身（与 target 的 source 声明无关）；params 取 target 的 source.params。 */
  const fireReload = (target: string, providerId: string): void => {
    const node = collectFields(options.schema().nodes).find((n) => n.id === target)
    const entry = fieldOptions[target]
    if (!node || !entry) return // 未知 target 由配置检查拦截（Task 1），运行时跳过
    void load(target, { kind: 'provider', providerId, params: node.source?.params })
  }

  /** 初载：表填充后对所有 provider 字段立即 load 一次（不走 reaction 触发限定）。 */
  const initialLoad = (): void => {
    for (const node of collectFields(options.schema().nodes)) {
      if (node.source?.kind === 'provider') void load(node.id, node.source)
    }
  }

  /** 集合与上一轮做差集，有差异的键记入 applied 并整体替换（new Set 触发响应）。 */
  const applySet = (current: Ref<Set<string>>, next: Set<string>, applied: Set<string>): void => {
    const prev = current.value
    const removed = [...prev].filter((id) => !next.has(id))
    const added = [...next].filter((id) => !prev.has(id))
    if (removed.length === 0 && added.length === 0) return
    for (const id of removed) applied.add(id)
    for (const id of added) applied.add(id)
    current.value = new Set(next)
  }

  /** 一轮：收集 reactions → 求值激活态 → 全量重算两个集合 → 应用动作；返回实际发生变化的键集（setValue 写入 + 集合差集），空集 = 收敛。 */
  const applyRound = (changed: Set<string> | undefined, firedReloads: Set<string>): Set<string> => {
    const applied = new Set<string>()
    const nextHidden = new Set<string>()
    const nextDisabled = new Set<string>()
    for (const node of collectFields(options.schema().nodes)) {
      node.reactions?.forEach((reaction, ri) => {
        // 激活判定：when === undefined 恒真；隐藏字段（静态与运行时）的联动同样参与
        const active = reaction.when === undefined || evalCondition(reaction.when, options.values)
        let fireReloads = false
        if (reaction.actions.some((a) => a.kind === 'reloadOptions')) {
          const key = `${node.id}:${ri}`
          const wasActive = prevActive.has(key)
          // 触发限定：新建激，或持续激活且 watch 命中本轮 changed 键集
          fireReloads = active && (!wasActive || (changed !== undefined && reaction.watch.some((w) => changed.has(w))))
          if (active) prevActive.add(key)
          else prevActive.delete(key)
        }
        if (!active) return
        for (const action of reaction.actions) {
          if (action.kind === 'setVisible') {
            // hide-wins：false 进集合，true 只是不进；同 target 反向并存时保守态保留（不覆盖基础 hidden）
            if (action.value === false) nextHidden.add(action.target)
          } else if (action.kind === 'setDisabled') {
            if (action.value === true) nextDisabled.add(action.target)
          } else if (action.kind === 'setValue') {
            // 仅实际变化才写；每条动作独立调用，host 收到逐字段增量
            if (options.values[action.target] !== action.value) {
              options.setValue(action.target, action.value, 'linkage')
              applied.add(action.target)
            }
          } else if (action.kind === 'reloadOptions' && fireReloads) {
            // firedReloads（target + providerId）在一次 runAll 内去重
            const dedupe = `${action.target}:${action.providerId}`
            if (!firedReloads.has(dedupe)) {
              firedReloads.add(dedupe)
              fireReload(action.target, action.providerId)
            }
          }
        }
      })
    }
    applySet(reactionHidden, nextHidden, applied)
    applySet(reactionDisabled, nextDisabled, applied)
    return applied
  }

  /** 值快照（浅引用拷贝）：store 写入均为整键替换，引用比对判定外部变化；深拷贝会使数组/对象值恒判「已变化」。 */
  let lastSnapshot: FormValues = { ...options.values }
  const diffSnapshot = (): Set<string> => {
    const changed = new Set<string>()
    const keys = new Set([...Object.keys(lastSnapshot), ...Object.keys(options.values)])
    for (const k of keys) {
      if (lastSnapshot[k] !== options.values[k]) changed.add(k)
    }
    return changed
  }

  /** 轮次循环：赋值沿变化键传播直至收敛；互写常量赋值必然 ≤2 轮自然收敛，上限为防御兜底（仅未来表达式扩展可触达）。 */
  const runAll = (firstChanged: Set<string> | undefined): void => {
    const firedReloads = new Set<string>()
    let written: Set<string> = firstChanged ?? diffSnapshot()
    let converged = false
    for (let round = 1; round <= max; round++) {
      const applied = applyRound(written, firedReloads)
      if (applied.size === 0) {
        converged = true
        break
      }
      written = applied
    }
    lastSnapshot = { ...options.values }
    if (!converged) console.warn(`[form-builder] 联动传播超过 ${max} 轮，已停止应用后续赋值`)
  }

  const scope = effectScope()
  scope.run(() => {
    // deep watch：Vue 批处理合并同一 tick 的多次写入，满足「同一轮合并更新」
    watch(options.values, () => runAll(undefined), { deep: true })
  })
  const abortAll = (): void => {
    for (const controller of inflight.values()) controller.abort()
    inflight.clear()
  }
  const stop = (): void => {
    abortAll()
    scope.stop()
  }
  if (getCurrentScope()) onScopeDispose(stop)

  /** Schema 替换：abort 在飞 → 补建表项（已存在保持身份与上次选项）→ 初载 → 重跑一轮。 */
  const reset = (): void => {
    abortAll()
    ensureEntries()
    initialLoad()
    runAll(undefined)
  }

  // 初始化：补表 → prevActive 全真（避免 init 轮「新建激」与初载双发）→ 初载 → 初始化轮（调用点在 fillDefaults 之后，条件可见默认值）
  ensureEntries()
  for (const node of collectFields(options.schema().nodes)) {
    node.reactions?.forEach((reaction, ri) => {
      if (reaction.actions.some((a) => a.kind === 'reloadOptions')) prevActive.add(`${node.id}:${ri}`)
    })
  }
  initialLoad()
  runAll(undefined)

  return { reactionHidden, reactionDisabled, fieldOptions, reset, stop }
}
