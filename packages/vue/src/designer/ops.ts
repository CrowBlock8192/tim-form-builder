import type { FormNode, FormSchema, LayoutNode } from '@tim-form/form-builder-core'

/**
 * 设计器的不可变 Schema 操作：全部返回新对象，未修改的节点保持引用相等。
 * 更新入口唯一——所有编辑（拖放、排序、复制、删除、属性修改、JSON 导入）都经这些函数生成快照。
 */

/** 遍历替换：对每个节点应用 `fn`，返回 undefined 表示保持原引用。 */
function mapTree(nodes: FormNode[], fn: (node: FormNode) => FormNode | undefined): FormNode[] {
  const result: FormNode[] = []
  let changed = false
  for (const node of nodes) {
    const mapped = fn(node) ?? node
    if (mapped !== node) changed = true
    if (mapped.kind === 'layout') {
      const layout = mapped as LayoutNode
      const regions = layout.regions.map((region) => {
        const nextNodes = mapTree(region.nodes, fn)
        if (nextNodes === region.nodes) return region
        return { ...region, nodes: nextNodes }
      })
      const nextLayout = regions.some((r, i) => r !== layout.regions[i]) ? { ...layout, regions } : layout
      if (nextLayout !== mapped) changed = true
      result.push(nextLayout)
      continue
    }
    result.push(mapped)
  }
  return changed ? result : nodes
}

function mapSchema(schema: FormSchema, fn: (node: FormNode) => FormNode | undefined): FormSchema {
  const nodes = mapTree(schema.nodes, fn)
  return nodes === schema.nodes ? schema : { ...schema, nodes }
}

/** 修改单个节点（浅合并 patch），其余节点保持引用相等。 */
export function patchNode(schema: FormSchema, id: string, patch: Partial<FormNode>): FormSchema {
  return mapSchema(schema, (node) => (node.id === id ? ({ ...node, ...patch } as FormNode) : undefined))
}

/** 删除节点；目标不存在时原样返回。 */
export function removeNode(schema: FormSchema, id: string): FormSchema {
  const walk = (nodes: FormNode[]): FormNode[] | null => {
    const idx = nodes.findIndex((n) => n.id === id)
    if (idx >= 0) return [...nodes.slice(0, idx), ...nodes.slice(idx + 1)]
    for (const node of nodes) {
      if (node.kind !== 'layout') continue
      for (let i = 0; i < node.regions.length; i++) {
        const region = node.regions[i]
        if (!region) continue
        const next = walk(region.nodes)
        if (next) {
          const regions = node.regions.map((r, ri) => (ri === i ? { ...r, nodes: next } : r))
          return nodes.map((n) => (n.id === node.id ? { ...node, regions } : n))
        }
      }
    }
    return null
  }
  const next = walk(schema.nodes)
  return next ? { ...schema, nodes: next } : schema
}

/** 在目标节点后插入；`afterId` 为 null 时追加到根列表末尾。 */
export function insertAfter(schema: FormSchema, afterId: string | null, node: FormNode): FormSchema {
  if (afterId === null) return { ...schema, nodes: [...schema.nodes, node] }
  const walk = (nodes: FormNode[]): FormNode[] | null => {
    const idx = nodes.findIndex((n) => n.id === afterId)
    if (idx >= 0) return [...nodes.slice(0, idx + 1), node, ...nodes.slice(idx + 1)]
    for (const n of nodes) {
      if (n.kind !== 'layout') continue
      for (let i = 0; i < n.regions.length; i++) {
        const region = n.regions[i]
        if (!region) continue
        const next = walk(region.nodes)
        if (next) {
          const regions = n.regions.map((r, ri) => (ri === i ? { ...r, nodes: next } : r))
          return nodes.map((x) => (x.id === n.id ? { ...n, regions } : x))
        }
      }
    }
    return null
  }
  const next = walk(schema.nodes)
  return next ? { ...schema, nodes: next } : schema
}

/** 按列表 id（root 或区域 id）对节点列表应用一次纯变换，其余路径保持引用相等。 */
export function mutateListById(
  schema: FormSchema,
  listId: string,
  mutate: (nodes: FormNode[]) => FormNode[],
): FormSchema {
  const walk = (list: FormNode[]): FormNode[] | null => {
    if (listId === 'root') return mutate(list)
    for (const n of list) {
      if (n.kind !== 'layout') continue
      for (let i = 0; i < n.regions.length; i++) {
        const region = n.regions[i]
        if (!region) continue
        if (region.id === listId) {
          const regions = n.regions.map((r, ri) => (ri === i ? { ...r, nodes: mutate(region.nodes) } : r))
          return list.map((x) => (x.id === n.id ? { ...n, regions } : x))
        }
        const next = walk(region.nodes)
        if (next) {
          const regions = n.regions.map((r, ri) => (ri === i ? { ...r, nodes: next } : r))
          return list.map((x) => (x.id === n.id ? { ...n, regions } : x))
        }
      }
    }
    return null
  }
  const next = walk(schema.nodes)
  return next ? { ...schema, nodes: next } : schema
}

/** 整体替换某个列表（根列表或区域列表）。 */
export function replaceList(
  schema: FormSchema,
  listId: string,
  nodes: FormNode[],
): FormSchema {
  if (listId === 'root') return { ...schema, nodes }
  const walk = (list: FormNode[]): FormNode[] | null => {
    for (const n of list) {
      if (n.kind !== 'layout') continue
      for (let i = 0; i < n.regions.length; i++) {
        const region = n.regions[i]
        if (!region) continue
        if (region.id === listId) {
          const regions = n.regions.map((r, ri) => (ri === i ? { ...r, nodes } : r))
          return list.map((x) => (x.id === n.id ? { ...n, regions } : x))
        }
        const next = walk(region.nodes)
        if (next) {
          const regions = n.regions.map((r, ri) => (ri === i ? { ...r, nodes: next } : r))
          return list.map((x) => (x.id === n.id ? { ...n, regions } : x))
        }
      }
    }
    return null
  }
  const next = walk(schema.nodes)
  return next ? { ...schema, nodes: next } : schema
}

/** 节点是否存在于树中。 */
export function hasNode(schema: FormSchema, id: string): boolean {
  const walk = (nodes: FormNode[]): boolean => nodes.some((n) => n.id === id || (n.kind === 'layout' && n.regions.some((r) => walk(r.nodes))))
  return walk(schema.nodes)
}

/** 按节点 id 查找节点（深度优先）。 */
export function findNodeById(schema: FormSchema, id: string): FormNode | undefined {
  let found: FormNode | undefined
  const walk = (nodes: FormNode[]): void => {
    for (const n of nodes) {
      if (found) return
      if (n.id === id) {
        found = n
        return
      }
      if (n.kind === 'layout') n.regions.forEach((r) => walk(r.nodes))
    }
  }
  walk(schema.nodes)
  return found
}

/** 收集全部已用节点 id（含布局区域 id）。 */
export function collectIds(nodes: FormNode[], into: Set<string> = new Set()): Set<string> {
  const walk = (list: FormNode[]): void => {
    for (const n of list) {
      into.add(n.id)
      if (n.kind === 'layout') n.regions.forEach((r) => (into.add(r.id), walk(r.nodes)))
    }
  }
  walk(nodes)
  return into
}
