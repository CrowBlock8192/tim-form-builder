<script setup lang="ts">
import { computed } from 'vue'
import type { FieldNode, FormNode, JsonObject, JsonValue } from '@tim/form-builder-vue'
import OptionsList from './OptionsList.vue'
import JsonArea from './JsonArea.vue'

/**
 * 字段类型专属属性编辑器（仅迁移规范定义的 props 键）。
 * 编辑经 `patch` 上报完整 props/source，由设计器生成受控快照。
 */
const props = defineProps<{
  node: FieldNode
  patch: (partial: Partial<FormNode>) => void
}>()

const p = computed(() => (props.node.props ?? {}) as JsonObject)
const arcoExt = computed(() => (props.node.extensions?.['arco'] ?? {}) as Record<string, JsonValue>)

function setProp(key: string, value: unknown): void {
  const next: JsonObject = { ...p.value }
  if (value === undefined || value === '' || value === false) delete next[key]
  else next[key] = value as JsonValue
  props.patch({ props: next })
}

function setArcoExt(key: string, value: unknown): void {
  const ext = { ...arcoExt.value }
  if (value) ext[key] = value as JsonValue
  else delete ext[key]
  const nextExtensions: JsonObject = { ...(props.node.extensions ?? {}), arco: ext }
  props.patch({ extensions: nextExtensions })
}

const num = (v: unknown) => (typeof v === 'number' ? v : undefined)
const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
const dateModes = [
  { label: '日期', value: 'date' },
  { label: '周', value: 'week' },
  { label: '月份', value: 'month' },
  { label: '季度', value: 'quarter' },
  { label: '年份', value: 'year' },
]
</script>

<template>
  <!-- 文本类 -->
  <template v-if="['input', 'textarea'].includes(node.type)">
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" allow-clear @change="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item label="最大长度"><a-input-number size="small" :model-value="num(p.maxLength)" :min="1" @change="(v: unknown) => setProp('maxLength', v)" /></a-form-item>
    <a-form-item label="允许清空"><a-switch size="small" :model-value="p.clearable === true" @change="(v: boolean) => setProp('clearable', v)" /></a-form-item>
    <template v-if="node.type === 'textarea'">
      <a-form-item label="最小行数"><a-input-number size="small" :model-value="num(p.minRows)" :min="1" @change="(v: unknown) => setProp('minRows', v)" /></a-form-item>
      <a-form-item label="最大行数"><a-input-number size="small" :model-value="num(p.maxRows)" :min="1" @change="(v: unknown) => setProp('maxRows', v)" /></a-form-item>
    </template>
    <a-form-item v-if="node.type === 'input'" label="前缀文字"><a-input size="small" :model-value="str(arcoExt.prepend)" allow-clear @change="(v: string) => setArcoExt('prepend', v)" /></a-form-item>
    <a-form-item v-if="node.type === 'input'" label="后缀文字"><a-input size="small" :model-value="str(arcoExt.append)" allow-clear @change="(v: string) => setArcoExt('append', v)" /></a-form-item>
  </template>

  <!-- 数字 -->
  <template v-else-if="node.type === 'input-number'">
    <a-form-item label="最小值"><a-input-number size="small" :model-value="num(p.min)" @change="(v: unknown) => setProp('min', v)" /></a-form-item>
    <a-form-item label="最大值"><a-input-number size="small" :model-value="num(p.max)" @change="(v: unknown) => setProp('max', v)" /></a-form-item>
    <a-form-item label="步长"><a-input-number size="small" :model-value="num(p.step)" :min="0" @change="(v: unknown) => setProp('step', v)" /></a-form-item>
    <a-form-item label="小数位"><a-input-number size="small" :model-value="num(p.precision)" :min="0" @change="(v: unknown) => setProp('precision', v)" /></a-form-item>
    <a-form-item label="单位后缀"><a-input size="small" :model-value="str(p.suffix)" allow-clear @change="(v: string) => setProp('suffix', v)" /></a-form-item>
  </template>

  <!-- 标签输入 -->
  <template v-else-if="node.type === 'input-tag'">
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" allow-clear @change="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item label="最多标签数"><a-input-number size="small" :model-value="num(p.maxTagCount)" :min="1" @change="(v: unknown) => setProp('maxTagCount', v)" /></a-form-item>
  </template>

  <!-- 选项类 -->
  <template v-else-if="['select', 'radio', 'checkbox'].includes(node.type)">
    <a-form-item label="占位提示" v-if="node.type === 'select'"><a-input size="small" :model-value="str(p.placeholder)" allow-clear @change="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item label="允许多选" v-if="node.type !== 'radio'"><a-switch size="small" :model-value="p.multiple === true" @change="(v: boolean) => setProp('multiple', v)" /></a-form-item>
    <a-form-item label="允许搜索" v-if="node.type === 'select'"><a-switch size="small" :model-value="p.allowSearch === true" @change="(v: boolean) => setProp('allowSearch', v)" /></a-form-item>
    <a-form-item label="允许创建" v-if="node.type === 'select'"><a-switch size="small" :model-value="p.allowCreate === true" @change="(v: boolean) => setProp('allowCreate', v)" /></a-form-item>
    <a-form-item label="排列方向" v-if="node.type !== 'select'">
      <a-radio-group size="small" type="button" :model-value="(str(p.direction) ?? 'horizontal') as 'horizontal' | 'vertical'" @change="(v: unknown) => setProp('direction', v)">
        <a-radio value="horizontal">横向</a-radio>
        <a-radio value="vertical">纵向</a-radio>
      </a-radio-group>
    </a-form-item>
    <a-form-item label="选项列表"><OptionsList :node="node" :patch="patch" /></a-form-item>
  </template>

  <!-- 评分 -->
  <template v-else-if="node.type === 'rate'">
    <a-form-item label="星星总数"><a-input-number size="small" :model-value="num(p.count)" :min="1" @change="(v: unknown) => setProp('count', v)" /></a-form-item>
    <a-form-item label="允许半星"><a-switch size="small" :model-value="p.allowHalf === true" @change="(v: boolean) => setProp('allowHalf', v)" /></a-form-item>
  </template>

  <!-- 滑块 -->
  <template v-else-if="node.type === 'slider'">
    <a-form-item label="最小值"><a-input-number size="small" :model-value="num(p.min)" @change="(v: unknown) => setProp('min', v)" /></a-form-item>
    <a-form-item label="最大值"><a-input-number size="small" :model-value="num(p.max)" @change="(v: unknown) => setProp('max', v)" /></a-form-item>
    <a-form-item label="步长"><a-input-number size="small" :model-value="num(p.step)" :min="0" @change="(v: unknown) => setProp('step', v)" /></a-form-item>
    <a-form-item label="显示步进"><a-switch size="small" :model-value="p.showSteps === true" @change="(v: boolean) => setProp('showSteps', v)" /></a-form-item>
    <a-form-item label="刻度标记"><JsonArea :value="p.marks" :rows="4" placeholder='{"0": "0", "50": "50"}' :commit="(v) => setProp('marks', v)" /></a-form-item>
  </template>

  <!-- 日期 -->
  <template v-else-if="node.type === 'date-picker'">
    <a-form-item label="范围模式"><a-switch size="small" :model-value="p.range === true" @change="(v: boolean) => setProp('range', v)" /></a-form-item>
    <a-form-item label="精度">
      <a-select size="small" :model-value="str(p.mode) ?? 'date'" @change="(v: unknown) => setProp('mode', v === 'date' ? undefined : v)">
        <a-option v-for="m in dateModes" :key="m.value" :label="m.label" :value="m.value" />
      </a-select>
    </a-form-item>
    <a-form-item label="显示时间"><a-switch size="small" :model-value="p.showTime === true" @change="(v: boolean) => setProp('showTime', v)" /></a-form-item>
    <a-form-item label="展示格式"><a-input size="small" :model-value="str(p.format)" placeholder="YYYY-MM-DD" allow-clear @change="(v: string) => setProp('format', v)" /></a-form-item>
  </template>

  <!-- 级联 -->
  <template v-else-if="node.type === 'cascader'">
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" allow-clear @change="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item label="允许多选"><a-switch size="small" :model-value="p.multiple === true" @change="(v: boolean) => setProp('multiple', v)" /></a-form-item>
    <a-form-item label="可选任意级"><a-switch size="small" :model-value="p.checkStrictly === true" @change="(v: boolean) => setProp('checkStrictly', v)" /></a-form-item>
    <a-form-item label="选项树（JSON）">
      <JsonArea
        :value="node.source?.kind === 'static' ? node.source.options : undefined"
        :rows="6"
        placeholder='[{"label":"省","value":"1","children":[…]}]'
        :commit="(v) => patch({ source: v === undefined ? undefined : { kind: 'static', options: v as never } } as Partial<FormNode>)"
      />
    </a-form-item>
  </template>

  <!-- 上传（UI 配置；上传运行时见 services.upload） -->
  <template v-else-if="node.type === 'upload'">
    <a-form-item label="列表样式">
      <a-radio-group size="small" type="button" :model-value="(str(p.listType) ?? 'picture') as 'picture' | 'text'" @change="(v: unknown) => setProp('listType', v)">
        <a-radio value="picture">图片</a-radio>
        <a-radio value="text">文件</a-radio>
      </a-radio-group>
    </a-form-item>
    <a-form-item label="允许多文件"><a-switch size="small" :model-value="p.multiple === true" @change="(v: boolean) => setProp('multiple', v)" /></a-form-item>
    <a-form-item label="数量上限"><a-input-number size="small" :model-value="num(p.limit)" :min="1" @change="(v: unknown) => setProp('limit', v)" /></a-form-item>
    <a-form-item label="可拖拽"><a-switch size="small" :model-value="p.draggable === true" @change="(v: boolean) => setProp('draggable', v)" /></a-form-item>
    <a-form-item label="接受类型"><JsonArea :value="p.accept" :rows="2" placeholder='[".jpg", ".png"]' :commit="(v) => setProp('accept', v)" /></a-form-item>
    <a-form-item label="提示文案"><a-input size="small" :model-value="str(p.tip)" allow-clear @change="(v: string) => setProp('tip', v)" /></a-form-item>
  </template>

  <!-- 开关：无可编辑 props（checkedValue 经 JSON 面板设置） -->
  <template v-else-if="node.type === 'switch'">
    <div class="fb-editor-hint">开关无专属属性；自定义选中值可经 JSON 面板设置 props.checkedValue</div>
  </template>
</template>
