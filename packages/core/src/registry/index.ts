import { builtinTypes } from './builtin.js'
import type { FormNode, LayoutNode, WidgetTypeMeta } from '../schema/types.js'

export { builtinTypes, builtinTypeNames, isBuiltinType } from './builtin.js'
export type { WidgetTypeMeta, WidgetValueKind } from '../schema/types.js'

/** 框架无关的协议注册表：类型名 → 元数据。视图组件由各框架包另行注册。 */
export type MetaRegistry = Record<string, WidgetTypeMeta>

export interface CreateRegistryOptions {
  /** 需要显式允许覆盖的内置类型名。 */
  overwrite?: string[]
}

/** 基于内置类型创建注册表；重复注册且未声明覆盖时抛错。 */
export function createRegistry(metas: WidgetTypeMeta[] = [], options: CreateRegistryOptions = {}): MetaRegistry {
  const registry: MetaRegistry = { ...builtinTypes }
  const overwrite = new Set(options.overwrite ?? [])
  for (const meta of metas) {
    if (!meta.type) throw new Error('[form-builder] 注册项缺少 type')
    const exists = Object.prototype.hasOwnProperty.call(registry, meta.type)
    const isBuiltin = Object.prototype.hasOwnProperty.call(builtinTypes, meta.type)
    if (exists && isBuiltin && !overwrite.has(meta.type)) {
      throw new Error(`[form-builder] 类型 "${meta.type}" 已内置注册，覆盖需在 overwrite 中显式声明`)
    }
    if (exists && !isBuiltin) throw new Error(`[form-builder] 类型 "${meta.type}" 重复注册`)
    registry[meta.type] = meta
  }
  return registry
}

/** 生成节点 ID；8 位、大小写字母与数字，与旧版 generateUID 格式兼容。 */
export function generateNodeId(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let id = ''
  const bytes = new Uint8Array(8)
  const webCrypto = (globalThis as { crypto?: { getRandomValues(a: Uint8Array): Uint8Array } }).crypto
  if (webCrypto) webCrypto.getRandomValues(bytes)
  else for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256)
  for (const b of bytes) id += alphabet[b % alphabet.length]
  return id
}

/**
 * 用注册表默认工厂生成一个可直接放入 Schema 的节点，并补齐 ID 与区域 ID。
 * 区域 ID 为 `${nodeId}-r${index}`，保证同一节点下唯一且与迁移器一致。
 */
export function createNode(type: string, id: string, meta: WidgetTypeMeta): FormNode {
  const base = meta.defaultNode?.() ?? {}
  const node = { ...base, type, id, kind: meta.kind } as FormNode
  if (node.kind === 'layout') {
    const layout = node as LayoutNode
    layout.regions = (layout.regions ?? []).map((r, i) => ({ ...r, id: `${id}-r${i}` }))
  }
  return node
}

/** 深拷贝节点并为节点及其全部后代重新生成 ID（复制用）。区域 ID 随新 ID 重建。 */
export function cloneNodeWithNewIds(node: FormNode, taken: Set<string> = new Set()): FormNode {
  const fresh = (): string => {
    let id = generateNodeId()
    while (taken.has(id)) id = generateNodeId()
    taken.add(id)
    return id
  }
  const walk = (n: FormNode): FormNode => {
    const copy = JSON.parse(JSON.stringify(n)) as FormNode
    copy.id = fresh()
    if (copy.kind === 'layout') {
      copy.regions = copy.regions.map((r, i) => ({ ...r, id: `${copy.id}-r${i}`, nodes: r.nodes.map(walk) }))
    }
    return copy
  }
  return walk(node)
}

/**
 * 遍历全部节点（深度优先，含嵌套）。布局节点也会被访问。
 */
export function walkNodes(nodes: FormNode[], visit: (node: FormNode, parent: FormNode[] | LayoutNode['regions'][number], index: number) => void): void {
  nodes.forEach((n, i) => {
    visit(n, nodes, i)
    if (n.kind === 'layout') n.regions.forEach((r) => walkNodes(r.nodes, visit))
  })
}

/** 返回全部字段节点（扁平列表），顺序与文档一致。 */
export function collectFields(nodes: FormNode[]): Extract<FormNode, { kind: 'field' }>[] {
  const out: Extract<FormNode, { kind: 'field' }>[] = []
  walkNodes(nodes, (n) => {
    if (n.kind === 'field') out.push(n)
  })
  return out
}
