<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { collectIds, findNodeById, type FieldNode, type FormNode, type FormSchema, type LayoutNode, type DisplayNode, type ValidationRule } from '@tim/form-builder-vue'
import { useDesignerCanvas } from './context.js'
import FieldPropsEditor from './editors/FieldPropsEditor.vue'
import LayoutPropsEditor from './editors/LayoutPropsEditor.vue'
import DisplayPropsEditor from './editors/DisplayPropsEditor.vue'
import JsonArea from './editors/JsonArea.vue'

/**
 * 属性面板：未选中 → 表单配置；选中字段 → 基础属性 + 规则 + 类型属性；选中布局/展示 → 类型属性。
 * 全部编辑经画布上下文生成受控快照。
 */
const props = defineProps<{ schema: FormSchema }>()

const canvas = useDesignerCanvas()

const node = computed(() => (canvas.selectedId.value ? findNodeById(props.schema, canvas.selectedId.value) : undefined))
const fieldNode = computed(() => (node.value?.kind === 'field' ? (node.value as FieldNode) : undefined))
const layoutNode = computed(() => (node.value?.kind === 'layout' ? (node.value as LayoutNode) : undefined))
const displayNode = computed(() => (node.value?.kind === 'display' ? (node.value as DisplayNode) : undefined))
const metaTitle = computed(() => node.value?.type ?? '')

const patch = (partial: Partial<FormNode>): void => {
  if (node.value) canvas.patchNode(node.value.id, partial)
}

/* ---------- id 编辑：唯一性 + 合法字符 ---------- */
const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/
const idText = ref('')
const idError = ref('')

watch(
  () => node.value?.id,
  (id) => {
    idText.value = id ?? ''
    idError.value = ''
  },
  { immediate: true },
)

function commitId(): void {
  const next = idText.value.trim()
  const nodeValue = node.value
  if (!nodeValue || next === nodeValue.id) return
  if (!NODE_ID_PATTERN.test(next)) {
    idError.value = '仅允许字母、数字、下划线与连字符，长度 1–64'
    idText.value = nodeValue.id
    return
  }
  const taken = collectIds(props.schema.nodes)
  taken.delete(nodeValue.id)
  if (taken.has(next)) {
    idError.value = `id "${next}" 已被占用`
    idText.value = nodeValue.id
    return
  }
  idError.value = ''
  patch({ id: next })
}

function setCommon(key: 'label' | 'tooltip' | 'hideLabel' | 'required' | 'disabled' | 'hidden', value: unknown): void {
  const next = { ...node.value } as Record<string, unknown>
  if (value === undefined || value === '' || value === false) delete next[key]
  else next[key] = value
  canvas.patchNode(node.value!.id, next as Partial<FormNode>)
}

const form = computed(() => props.schema.form)
</script>

<template>
  <aside class="fb-attr-panel">
    <!-- 未选中：表单配置 -->
    <template v-if="!node">
      <div class="fb-attr-panel__title">表单配置</div>
      <a-form layout="vertical" size="small">
        <a-form-item label="布局">
          <a-radio-group type="button" size="small" :model-value="form.layout" @change="(v: unknown) => canvas.updateFormConfig({ layout: v as 'vertical' | 'horizontal' | 'inline' })">
            <a-radio value="vertical">垂直</a-radio>
            <a-radio value="horizontal">水平</a-radio>
            <a-radio value="inline">行内</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item label="尺寸">
          <a-select :model-value="form.size ?? 'medium'" @change="(v: unknown) => canvas.updateFormConfig({ size: v as 'small' | 'medium' | 'large' })">
            <a-option label="medium" value="medium" /><a-option label="small" value="small" /><a-option label="large" value="large" />
          </a-select>
        </a-form-item>
        <a-form-item label="标签对齐">
          <a-radio-group type="button" size="small" :model-value="form.labelAlign ?? 'left'" @change="(v: unknown) => canvas.updateFormConfig({ labelAlign: v as 'left' | 'right' })">
            <a-radio value="left">左</a-radio>
            <a-radio value="right">右</a-radio>
          </a-radio-group>
        </a-form-item>
      </a-form>
      <div class="fb-editor-hint">点击画布中的节点编辑其属性；拖拽控件可排序或放入栅格列、页签内。</div>
    </template>

    <!-- 选中节点 -->
    <template v-else>
      <div class="fb-attr-panel__title">节点属性 — {{ metaTitle }}</div>
      <a-form layout="vertical" size="small">
        <a-form-item label="节点 id" :validate-status="idError ? 'error' : undefined" :error="idError">
          <a-input v-model="idText" size="small" allow-clear @blur="commitId" @press-enter="commitId" />
        </a-form-item>

        <!-- 字段通用属性 -->
        <template v-if="fieldNode">
          <a-form-item label="标签"><a-input size="small" :model-value="fieldNode.label" allow-clear @change="(v: string) => setCommon('label', v)" /></a-form-item>
          <a-form-item label="标签提示"><a-input size="small" :model-value="fieldNode.tooltip" allow-clear @change="(v: string) => setCommon('tooltip', v)" /></a-form-item>
          <a-form-item label="隐藏标签"><a-switch size="small" :model-value="fieldNode.hideLabel === true" @change="(v: boolean) => setCommon('hideLabel', v)" /></a-form-item>
          <a-form-item label="必填"><a-switch size="small" :model-value="fieldNode.required === true" @change="(v: boolean) => setCommon('required', v)" /></a-form-item>
          <a-form-item label="禁用"><a-switch size="small" :model-value="fieldNode.disabled === true" @change="(v: boolean) => setCommon('disabled', v)" /></a-form-item>
          <a-form-item label="静态隐藏"><a-switch size="small" :model-value="fieldNode.hidden === true" @change="(v: boolean) => setCommon('hidden', v)" /></a-form-item>
          <a-form-item label="校验规则（JSON，追加在必填之后）">
            <JsonArea
              :value="fieldNode.rules"
              :rows="4"
              placeholder='[{"type":"email","message":"邮箱格式不正确"}]'
              :commit="(v) => patch({ rules: (v as ValidationRule[] | undefined) ?? undefined } as Partial<FormNode>)"
            />
          </a-form-item>
          <a-divider orientation="center">类型属性</a-divider>
          <FieldPropsEditor :node="fieldNode" :patch="patch" />
        </template>

        <!-- 布局 -->
        <template v-else-if="layoutNode">
          <a-divider orientation="center">类型属性</a-divider>
          <LayoutPropsEditor :node="layoutNode" :patch="patch" />
        </template>

        <!-- 展示 -->
        <template v-else-if="displayNode">
          <a-divider orientation="center">类型属性</a-divider>
          <DisplayPropsEditor :node="displayNode" :patch="patch" />
        </template>
      </a-form>
    </template>
  </aside>
</template>
