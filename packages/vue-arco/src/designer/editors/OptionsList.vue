<script setup lang="ts">
import { computed } from 'vue'
import type { DataSourceOption, FieldNode, FormNode } from '@tim/form-builder-vue'

/** 静态选项编辑（select / radio / checkbox）：标签-值成对增删改。 */
const props = defineProps<{
  node: FieldNode
  patch: (partial: Partial<FormNode>) => void
}>()

const rows = computed<DataSourceOption[]>(() => {
  const source = props.node.source
  return source?.kind === 'static' ? (source.options ?? []) : []
})

function write(next: DataSourceOption[]): void {
  props.patch({ source: { kind: 'static', options: next } } as Partial<FormNode>)
}

const setLabel = (i: number, label: string) => write(rows.value.map((o, oi) => (oi === i ? { ...o, label } : o)))
const setValue = (i: number, value: string) => write(rows.value.map((o, oi) => (oi === i ? { ...o, value } : o)))
const add = () => write([...rows.value, { label: `选项${rows.value.length + 1}`, value: `option ${rows.value.length + 1}` }])
const remove = (i: number) => write(rows.value.filter((_, oi) => oi !== i))
</script>

<template>
  <div v-for="(opt, i) in rows" :key="i" class="fb-editor-row">
    <a-input :model-value="opt.label" placeholder="标签" size="small" @change="(v: string) => setLabel(i, v)" />
    <a-input :model-value="String(opt.value)" placeholder="值" size="small" @change="(v: string) => setValue(i, v)" />
    <a-button size="mini" status="danger" @click="remove(i)">删</a-button>
  </div>
  <a-button size="mini" long class="fb-editor-row__add" @click="add">添加选项</a-button>
</template>
