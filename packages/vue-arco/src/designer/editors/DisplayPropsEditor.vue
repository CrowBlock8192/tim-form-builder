<script setup lang="ts">
import { computed } from 'vue'
import type { DisplayNode, FormNode } from '@tim-form/form-builder-vue'

/** 展示类型专属属性编辑器（button / typography / divider）。 */
const props = defineProps<{
  node: DisplayNode
  patch: (partial: Partial<FormNode>) => void
}>()

const p = computed(() => (props.node.props ?? {}) as Record<string, unknown>)

function setProp(key: string, value: unknown): void {
  const next = { ...p.value }
  if (value === undefined || value === '') delete next[key]
  else next[key] = value
  props.patch({ props: next } as Partial<FormNode>)
}

const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
</script>

<template>
  <template v-if="node.type === 'button'">
    <a-form-item label="按钮文字"><a-input size="small" placeholder="按钮" :model-value="node.label" allow-clear @update:model-value="(v: string) => patch({ label: v === '' ? undefined : v } as Partial<FormNode>)" /></a-form-item>
    <a-form-item label="样式">
      <a-select size="small" :model-value="str(p.variant) ?? 'primary'" @change="(v: unknown) => setProp('variant', v)">
        <a-option v-for="opt in ['primary', 'secondary', 'outline', 'dashed', 'text']" :key="opt" :label="opt" :value="opt" />
      </a-select>
    </a-form-item>
    <a-form-item label="状态">
      <a-select size="small" :model-value="str(p.status) ?? 'normal'" @change="(v: unknown) => setProp('status', v)">
        <a-option v-for="opt in ['normal', 'warning', 'success', 'danger']" :key="opt" :label="opt" :value="opt" />
      </a-select>
    </a-form-item>
    <a-form-item label="尺寸">
      <a-select size="small" :model-value="str(p.size) ?? 'medium'" @change="(v: unknown) => setProp('size', v)">
        <a-option v-for="opt in ['mini', 'small', 'medium', 'large']" :key="opt" :label="opt" :value="opt" />
      </a-select>
    </a-form-item>
  </template>

  <template v-else-if="node.type === 'typography'">
    <a-form-item label="文本内容"><a-input size="small" placeholder="文本" :model-value="node.label" allow-clear @update:model-value="(v: string) => patch({ label: v === '' ? undefined : v } as Partial<FormNode>)" /></a-form-item>
    <a-form-item label="颜色语义">
      <a-select size="small" :model-value="str(p.variant) ?? 'primary'" @change="(v: unknown) => setProp('variant', v)">
        <a-option v-for="opt in ['primary', 'secondary', 'success', 'warning', 'danger']" :key="opt" :label="opt" :value="opt" />
      </a-select>
    </a-form-item>
  </template>

  <template v-else-if="node.type === 'divider'">
    <a-form-item label="分割线文字"><a-input size="small" placeholder="分割线" :model-value="node.label" allow-clear @update:model-value="(v: string) => patch({ label: v === '' ? undefined : v } as Partial<FormNode>)" /></a-form-item>
    <a-form-item label="文字位置">
      <a-select size="small" :model-value="str(p.orientation) ?? 'center'" @change="(v: unknown) => setProp('orientation', v)">
        <a-option v-for="opt in ['left', 'center', 'right']" :key="opt" :label="opt" :value="opt" />
      </a-select>
    </a-form-item>
    <a-form-item label="线型">
      <a-select size="small" :model-value="str(p.lineType) ?? 'solid'" @change="(v: unknown) => setProp('lineType', v)">
        <a-option v-for="opt in ['solid', 'dashed', 'double', 'dotted']" :key="opt" :label="opt" :value="opt" />
      </a-select>
    </a-form-item>
  </template>
</template>
