<script setup lang="ts">
import { computed } from 'vue'
import { IconMinus } from '@arco-design/web-vue/es/icon/index.js'
import type { DataSourceOption, FieldNode, FormNode } from '@tim-form/form-builder-vue'
import JsonArea from './JsonArea.vue'

/**
 * 可选项编辑（select / radio / checkbox）：对齐旧版属性面板的数据源三态
 * （静态数据 / JSON数据 / 接口数据）。静态与 JSON 同写 `source.kind='static'`；
 * 接口数据无运行时（旧版同为占位），不改写 source；切换态记录在
 * `extensions.dataSourceMode`，缺省/非法值回落静态。
 */
const props = defineProps<{
  node: FieldNode
  patch: (partial: Partial<FormNode>) => void
}>()

type DataSourceMode = 'static' | 'json' | 'remote'

const mode = computed<DataSourceMode>(() => {
  const v = (props.node.extensions as Record<string, unknown> | undefined)?.dataSourceMode
  return v === 'json' || v === 'remote' ? v : 'static'
})

const rows = computed<DataSourceOption[]>(() => {
  const source = props.node.source
  return source?.kind === 'static' ? (source.options ?? []) : []
})

/** 静态编辑只消费数组形态；非数组（JSON 透传产生）由 schema 校验报错，编辑器按空处理。 */
const listRows = computed<DataSourceOption[]>(() => (Array.isArray(rows.value) ? rows.value : []))

function setMode(next: DataSourceMode): void {
  props.patch({ extensions: { ...(props.node.extensions ?? {}), dataSourceMode: next } } as Partial<FormNode>)
}

function write(next: DataSourceOption[]): void {
  props.patch({ source: { kind: 'static', options: next } } as Partial<FormNode>)
}

/** JSON 模式提交：非数组原样透传，schema 校验负责报错（与级联一致）。 */
const commitJson = (v: unknown): void => {
  props.patch({ source: { kind: 'static', options: v } } as Partial<FormNode>)
}

const setLabel = (i: number, label: string) => write(listRows.value.map((o, oi) => (oi === i ? { ...o, label } : o)))
const setValue = (i: number, value: string) => write(listRows.value.map((o, oi) => (oi === i ? { ...o, value } : o)))
const add = () => write([...listRows.value, { label: `选项${listRows.value.length + 1}`, value: `option ${listRows.value.length + 1}` }])
const remove = (i: number) => write(listRows.value.filter((_, oi) => oi !== i))
</script>

<template>
  <div class="flex flex-col w-full">
    <a-radio-group type="button" class="w-full fb-option-modes" :model-value="mode" @change="(v: unknown) => setMode(v as DataSourceMode)">
      <a-radio value="static">静态数据</a-radio>
      <a-radio value="json">JSON数据</a-radio>
      <a-radio value="remote">接口数据</a-radio>
    </a-radio-group>
    <!-- 静态数据 -->
    <template v-if="mode === 'static'">
      <div v-for="(opt, i) in listRows" :key="i" class="fb-option-row">
        <a-input :model-value="opt.label" placeholder="选项名" @update:model-value="(v: string) => setLabel(i, v)" />
        <a-input :model-value="String(opt.value)" placeholder="值" @update:model-value="(v: string) => setValue(i, v)" />
        <a-button status="danger" type="outline" class="fb-option-row__del" @click="remove(i)">
          <template #icon><IconMinus /></template>
        </a-button>
      </div>
      <a-button long type="outline" class="fb-option-row__add" @click="add">增加可选值</a-button>
    </template>
    <!-- JSON数据：编辑同一份静态选项 -->
    <JsonArea v-else-if="mode === 'json'" :value="rows" :rows="6" placeholder='[{"label":"选项","value":"option 1"}]' :commit="commitJson" />
    <!-- 接口数据：无运行时，占位 -->
    <div v-else class="fb-editor-hint">远程请求开发中</div>
  </div>
</template>
