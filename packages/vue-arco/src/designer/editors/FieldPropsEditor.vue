<script setup lang="ts">
import { computed } from 'vue'
import { useRendererContext, type FieldNode, type FormNode, type JsonObject, type JsonValue } from '@tim-form/form-builder-vue'
import DefaultValueEditor from './DefaultValueEditor.vue'
import OptionsList from './OptionsList.vue'
import JsonArea from './JsonArea.vue'

/**
 * 字段类型专属属性编辑器。各行排序与旧版 *-attribute.vue 逐一对应（用户习惯优先），
 * 已抽离到公共区的行（禁用等）与未迁移能力（颜色/样式/Token 等）不在本面板重复出现。
 * 编辑经 `patch` 上报完整 props/source/defaultValue，由设计器生成受控快照。
 */
const props = defineProps<{
  node: FieldNode
  patch: (partial: Partial<FormNode>) => void
}>()

const { metas } = useRendererContext()
const meta = computed(() => metas[props.node.type])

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
  <!-- 输入框：默认值→宽度→占位→前缀→后缀→最大长度→计数→只读→清空（对齐旧版 input-attribute） -->
  <template v-if="node.type === 'input'">
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="宽度"><a-input size="small" :model-value="str(p.width)" placeholder="如 100% / 200px" allow-clear @update:model-value="(v: string) => setProp('width', v)" /></a-form-item>
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" :placeholder="meta?.placeholder" allow-clear @update:model-value="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item label="前缀文字"><a-input size="small" placeholder="留空则不显示" :model-value="str(arcoExt.prepend)" allow-clear @update:model-value="(v: string) => setArcoExt('prepend', v)" /></a-form-item>
    <a-form-item label="后缀文字"><a-input size="small" placeholder="留空则不显示" :model-value="str(arcoExt.append)" allow-clear @update:model-value="(v: string) => setArcoExt('append', v)" /></a-form-item>
    <a-form-item label="最大长度"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.maxLength)" :min="1" @change="(v: unknown) => setProp('maxLength', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="显示字数统计"><a-switch size="small" :model-value="p.showWordLimit === true" @change="(v: boolean) => setProp('showWordLimit', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="只读"><a-switch size="small" :model-value="p.readonly === true" @change="(v: boolean) => setProp('readonly', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许清空"><a-switch size="small" :model-value="p.clearable === true" @change="(v: boolean) => setProp('clearable', v)" /></a-form-item>
  </template>

  <!-- 文本框：默认值→宽度→占位→最大长度→计数→行数→只读→清空（对齐旧版 textarea-attribute） -->
  <template v-else-if="node.type === 'textarea'">
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="宽度"><a-input size="small" :model-value="str(p.width)" placeholder="如 100% / 200px" allow-clear @update:model-value="(v: string) => setProp('width', v)" /></a-form-item>
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" :placeholder="meta?.placeholder" allow-clear @update:model-value="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item label="最大长度"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.maxLength)" :min="1" @change="(v: unknown) => setProp('maxLength', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="显示字数统计"><a-switch size="small" :model-value="p.showWordLimit === true" @change="(v: boolean) => setProp('showWordLimit', v)" /></a-form-item>
    <a-form-item label="最小行数"><a-input-number size="small" placeholder="留空默认 2 行" :model-value="num(p.minRows)" :min="1" @change="(v: unknown) => setProp('minRows', v)" /></a-form-item>
    <a-form-item label="最大行数"><a-input-number size="small" placeholder="留空默认 5 行" :model-value="num(p.maxRows)" :min="1" @change="(v: unknown) => setProp('maxRows', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="只读"><a-switch size="small" :model-value="p.readonly === true" @change="(v: boolean) => setProp('readonly', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许清空"><a-switch size="small" :model-value="p.clearable === true" @change="(v: boolean) => setProp('clearable', v)" /></a-form-item>
  </template>

  <!-- 数字：默认值→宽度→占位→最小→最大→小数位→步长→单位后缀→只读→清空（对齐旧版 input-number-attribute） -->
  <template v-else-if="node.type === 'input-number'">
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="宽度"><a-input size="small" :model-value="str(p.width)" placeholder="如 100% / 200px" allow-clear @update:model-value="(v: string) => setProp('width', v)" /></a-form-item>
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" :placeholder="meta?.placeholder" allow-clear @update:model-value="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item label="最小值"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.min)" @change="(v: unknown) => setProp('min', v)" /></a-form-item>
    <a-form-item label="最大值"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.max)" @change="(v: unknown) => setProp('max', v)" /></a-form-item>
    <a-form-item label="小数位"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.precision)" :min="0" @change="(v: unknown) => setProp('precision', v)" /></a-form-item>
    <a-form-item label="步长"><a-input-number size="small" placeholder="留空默认 1" :model-value="num(p.step)" :min="0" @change="(v: unknown) => setProp('step', v)" /></a-form-item>
    <a-form-item label="单位后缀"><a-input size="small" placeholder="如 元，留空则不显示" :model-value="str(p.suffix)" allow-clear @update:model-value="(v: string) => setProp('suffix', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="只读"><a-switch size="small" :model-value="p.readonly === true" @change="(v: boolean) => setProp('readonly', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许清空"><a-switch size="small" :model-value="p.clearable === true" @change="(v: boolean) => setProp('clearable', v)" /></a-form-item>
  </template>

  <!-- 标签输入：默认值→宽度→占位→最多标签数→只读→清空（对齐旧版 input-tag-attribute） -->
  <template v-else-if="node.type === 'input-tag'">
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="宽度"><a-input size="small" :model-value="str(p.width)" placeholder="如 100% / 200px" allow-clear @update:model-value="(v: string) => setProp('width', v)" /></a-form-item>
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" :placeholder="meta?.placeholder" allow-clear @update:model-value="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item label="最多标签数"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.maxTagCount)" :min="1" @change="(v: unknown) => setProp('maxTagCount', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="只读"><a-switch size="small" :model-value="p.readonly === true" @change="(v: boolean) => setProp('readonly', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许清空"><a-switch size="small" :model-value="p.clearable === true" @change="(v: boolean) => setProp('clearable', v)" /></a-form-item>
  </template>

  <!-- 下拉：选项→默认值→宽度→占位→多选→只读→清空→搜索→创建（对齐旧版 select-attribute） -->
  <template v-else-if="node.type === 'select'">
    <a-form-item label="可选项"><OptionsList :node="node" :patch="patch" /></a-form-item>
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="宽度"><a-input size="small" :model-value="str(p.width)" placeholder="如 100% / 200px" allow-clear @update:model-value="(v: string) => setProp('width', v)" /></a-form-item>
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" :placeholder="meta?.placeholder" allow-clear @update:model-value="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许多选"><a-switch size="small" :model-value="p.multiple === true" @change="(v: boolean) => setProp('multiple', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="只读"><a-switch size="small" :model-value="p.readonly === true" @change="(v: boolean) => setProp('readonly', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许清空"><a-switch size="small" :model-value="p.clearable === true" @change="(v: boolean) => setProp('clearable', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许搜索"><a-switch size="small" :model-value="p.allowSearch === true" @change="(v: boolean) => setProp('allowSearch', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许创建"><a-switch size="small" :model-value="p.allowCreate === true" @change="(v: boolean) => setProp('allowCreate', v)" /></a-form-item>
  </template>

  <!-- 单选：选项→默认值→排列方向（对齐旧版 radio-attribute；宽度视图未消费不展示） -->
  <template v-else-if="node.type === 'radio'">
    <a-form-item label="可选项"><OptionsList :node="node" :patch="patch" /></a-form-item>
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="排列方向">
      <a-radio-group size="small" type="button" :model-value="(str(p.direction) ?? 'horizontal') as 'horizontal' | 'vertical'" @change="(v: unknown) => setProp('direction', v)">
        <a-radio value="horizontal">横向</a-radio>
        <a-radio value="vertical">纵向</a-radio>
      </a-radio-group>
    </a-form-item>
  </template>

  <!-- 多选：选项→默认值→宽度→排列方向（对齐旧版 checkbox-attribute；旧版无多选开关，删除死属性行） -->
  <template v-else-if="node.type === 'checkbox'">
    <a-form-item label="可选项"><OptionsList :node="node" :patch="patch" /></a-form-item>
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="宽度"><a-input size="small" :model-value="str(p.width)" placeholder="如 100% / 200px" allow-clear @update:model-value="(v: string) => setProp('width', v)" /></a-form-item>
    <a-form-item label="排列方向">
      <a-radio-group size="small" type="button" :model-value="(str(p.direction) ?? 'horizontal') as 'horizontal' | 'vertical'" @change="(v: unknown) => setProp('direction', v)">
        <a-radio value="horizontal">横向</a-radio>
        <a-radio value="vertical">纵向</a-radio>
      </a-radio-group>
    </a-form-item>
  </template>

  <!-- 评分：默认值→星星总数→半星→只读（对齐旧版 rate-attribute；颜色/分级图标未迁移） -->
  <template v-else-if="node.type === 'rate'">
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="星星总数"><a-input-number size="small" placeholder="留空默认 5" :model-value="num(p.count)" :min="1" @change="(v: unknown) => setProp('count', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许半星"><a-switch size="small" :model-value="p.allowHalf === true" @change="(v: boolean) => setProp('allowHalf', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="只读"><a-switch size="small" :model-value="p.readonly === true" @change="(v: boolean) => setProp('readonly', v)" /></a-form-item>
  </template>

  <!-- 滑块：默认值→最小→最大→步长→步进→宽度→刻度（对齐旧版 slider-attribute；范围选择未迁移） -->
  <template v-else-if="node.type === 'slider'">
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="最小值"><a-input-number size="small" placeholder="留空默认 0" :model-value="num(p.min)" @change="(v: unknown) => setProp('min', v)" /></a-form-item>
    <a-form-item label="最大值"><a-input-number size="small" placeholder="留空默认 100" :model-value="num(p.max)" @change="(v: unknown) => setProp('max', v)" /></a-form-item>
    <a-form-item label="步长"><a-input-number size="small" placeholder="留空默认 1" :model-value="num(p.step)" :min="0" @change="(v: unknown) => setProp('step', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="显示步进"><a-switch size="small" :model-value="p.showSteps === true" @change="(v: boolean) => setProp('showSteps', v)" /></a-form-item>
    <a-form-item label="宽度"><a-input size="small" :model-value="str(p.width)" placeholder="如 100% / 200px" allow-clear @update:model-value="(v: string) => setProp('width', v)" /></a-form-item>
    <a-form-item label="刻度标记"><JsonArea :value="p.marks" :rows="4" placeholder='{"0": "0", "50": "50"}' :commit="(v: unknown) => setProp('marks', v)" /></a-form-item>
  </template>

  <!-- 级联：选项树→默认值→占位→多选→任意级→清空（对齐旧版 cascader-attribute；宽度视图未消费不展示） -->
  <template v-else-if="node.type === 'cascader'">
    <a-form-item label="选项树（JSON）">
      <JsonArea
        :value="node.source?.kind === 'static' ? node.source.options : undefined"
        :rows="6"
        placeholder='[{"label":"省","value":"1","children":[…]}]'
        :commit="(v: unknown) => patch({ source: v === undefined ? undefined : { kind: 'static', options: v as never } } as Partial<FormNode>)"
      />
    </a-form-item>
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="占位提示"><a-input size="small" :model-value="str(p.placeholder)" :placeholder="meta?.placeholder" allow-clear @update:model-value="(v: string) => setProp('placeholder', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许多选"><a-switch size="small" :model-value="p.multiple === true" @change="(v: boolean) => setProp('multiple', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="可选任意级"><a-switch size="small" :model-value="p.checkStrictly === true" @change="(v: boolean) => setProp('checkStrictly', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许清空"><a-switch size="small" :model-value="p.clearable === true" @change="(v: boolean) => setProp('clearable', v)" /></a-form-item>
  </template>

  <!-- 日期：范围→精度→默认值→宽度→格式→显示时间→只读→清空（对齐旧版 date-picker-attribute） -->
  <template v-else-if="node.type === 'date-picker'">
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="范围模式"><a-switch size="small" :model-value="p.range === true" @change="(v: boolean) => setProp('range', v)" /></a-form-item>
    <a-form-item label="精度">
      <a-select size="small" :model-value="str(p.mode) ?? 'date'" @change="(v: unknown) => setProp('mode', v === 'date' ? undefined : v)">
        <a-option v-for="m in dateModes" :key="m.value" :label="m.label" :value="m.value" />
      </a-select>
    </a-form-item>
    <DefaultValueEditor :node="node" :patch="patch" />
    <a-form-item label="宽度"><a-input size="small" :model-value="str(p.width)" placeholder="如 100% / 200px" allow-clear @update:model-value="(v: string) => setProp('width', v)" /></a-form-item>
    <a-form-item label="展示格式"><a-input size="small" :model-value="str(p.format)" placeholder="YYYY-MM-DD" allow-clear @update:model-value="(v: string) => setProp('format', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="显示时间"><a-switch size="small" :model-value="p.showTime === true" @change="(v: boolean) => setProp('showTime', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="只读"><a-switch size="small" :model-value="p.readonly === true" @change="(v: boolean) => setProp('readonly', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许清空"><a-switch size="small" :model-value="p.clearable === true" @change="(v: boolean) => setProp('clearable', v)" /></a-form-item>
  </template>

  <!-- 上传：提示→列表样式→多文件→数量→大小限制→类型→拖拽（对齐旧版 upload-attribute 可迁移子集；地址/Token 由宿主 services.upload 接管） -->
  <template v-else-if="node.type === 'upload'">
    <a-form-item label="提示文案"><a-input size="small" placeholder="留空则不显示" :model-value="str(p.tip)" allow-clear @update:model-value="(v: string) => setProp('tip', v)" /></a-form-item>
    <a-form-item label="列表样式">
      <a-radio-group size="small" type="button" :model-value="(str(p.listType) ?? 'picture') as 'picture' | 'text'" @change="(v: unknown) => setProp('listType', v)">
        <a-radio value="picture">图片</a-radio>
        <a-radio value="text">文件</a-radio>
      </a-radio-group>
    </a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="允许多文件"><a-switch size="small" :model-value="p.multiple === true" @change="(v: boolean) => setProp('multiple', v)" /></a-form-item>
    <a-form-item label="数量上限"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.limit)" :min="1" @change="(v: unknown) => setProp('limit', v)" /></a-form-item>
    <a-form-item label="大小限制 (MB)"><a-input-number size="small" placeholder="留空则不限制" :model-value="num(p.maxSizeMb)" :min="1" @change="(v: unknown) => setProp('maxSizeMb', v)" /></a-form-item>
    <a-form-item label="接受类型"><JsonArea :value="p.accept" :rows="2" placeholder='[".jpg", ".png"]' :commit="(v: unknown) => setProp('accept', v)" /></a-form-item>
    <a-form-item class="fb-switch-row" :label-col-style="{ margin: 0 }" label="可拖拽"><a-switch size="small" :model-value="p.draggable === true" @change="(v: boolean) => setProp('draggable', v)" /></a-form-item>
  </template>

  <!-- 开关：仅默认值（样式/颜色未迁移；自定义选中值可经 JSON 面板设置 props.checkedValue） -->
  <template v-else-if="node.type === 'switch'">
    <DefaultValueEditor :node="node" :patch="patch" />
  </template>
</template>
