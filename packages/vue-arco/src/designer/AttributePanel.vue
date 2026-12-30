<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  builtinTypes,
  collectIds,
  findNodeById,
  type FieldNode,
  type FormNode,
  type FormSchema,
  type JsonObject,
  type LayoutNode,
  type DisplayNode,
  type ValidationRule,
  type ValidationTrigger,
  type WidgetTypeMeta,
} from '@tim-form/form-builder-vue';
import { useDesignerCanvas } from './context.js';
import FieldPropsEditor from './editors/FieldPropsEditor.vue';
import LayoutPropsEditor from './editors/LayoutPropsEditor.vue';
import DisplayPropsEditor from './editors/DisplayPropsEditor.vue';
import JsonArea from './editors/JsonArea.vue';

/**
 * 属性面板：未选中 → 表单配置；选中字段 → 基础属性 + 规则 + 类型属性；选中布局/展示 → 类型属性。
 * 全部编辑经画布上下文生成受控快照。
 */
const props = defineProps<{ schema: FormSchema }>();

const canvas = useDesignerCanvas();

/* 双页签:选中节点自动切「组件设置」,清空选中回「表单设置」;允许手动切换 */
const activeTab = ref<'component' | 'form'>('form');
watch(
  () => canvas.selectedId.value,
  (id) => {
    activeTab.value = id ? 'component' : 'form';
  },
);

const node = computed(() =>
  canvas.selectedId.value
    ? findNodeById(props.schema, canvas.selectedId.value)
    : undefined,
);
const fieldNode = computed(() =>
  node.value?.kind === 'field' ? (node.value as FieldNode) : undefined,
);
const layoutNode = computed(() =>
  node.value?.kind === 'layout' ? (node.value as LayoutNode) : undefined,
);
const displayNode = computed(() =>
  node.value?.kind === 'display' ? (node.value as DisplayNode) : undefined,
);
const metaTitle = computed(() =>
  node.value ? (builtinTypes[node.value.type]?.title ?? node.value.type) : '',
);

const patch = (partial: Partial<FormNode>): void => {
  if (node.value) canvas.patchNode(node.value.id, partial);
};

/* ---------- 类型切换：同 kind 内切换，props/source/regions 按注册表默认工厂重置，label/id 保留 ---------- */
const typeOptions = computed(() => {
  const kind = node.value?.kind;
  if (!kind) return [];
  return Object.values(builtinTypes).filter(
    (meta: WidgetTypeMeta) => meta.kind === kind,
  );
});

function switchType(next: string): void {
  const nodeValue = node.value;
  if (!nodeValue || next === nodeValue.type) return;
  const fresh = builtinTypes[next]?.defaultNode?.() ?? {};
  patch({
    type: next,
    props: fresh.props ?? undefined,
    source: (fresh as Partial<FieldNode>).source,
    defaultValue: undefined,
    regions: (fresh as Partial<LayoutNode>).regions,
  } as Partial<FormNode>);
}

/* ---------- 校验触发时机：写入全部规则的 trigger（与迁移器约定一致） ---------- */
const triggers = computed<ValidationTrigger[]>(() => {
  const first = fieldNode.value?.rules?.find((rule) => rule.trigger?.length);
  return (first?.trigger ?? ['change']) as ValidationTrigger[];
});

function setTriggers(list: ValidationTrigger[]): void {
  const nodeValue = fieldNode.value;
  if (!nodeValue) return;
  const rules = (nodeValue.rules ?? []).map((rule) => ({
    ...rule,
    trigger: list.length ? list : undefined,
  }));
  if (
    nodeValue.required === true &&
    list.length > 0 &&
    !rules.some((rule) => rule.required === true)
  ) {
    rules.push({ required: true, trigger: list });
  }
  patch({ rules: rules.length > 0 ? rules : undefined } as Partial<FormNode>);
}

/* ---------- id 编辑：唯一性 + 合法字符 ---------- */
const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const idText = ref('');
const idError = ref('');

watch(
  () => node.value?.id,
  (id) => {
    idText.value = id ?? '';
    idError.value = '';
  },
  { immediate: true },
);

function commitId(): void {
  const next = idText.value.trim();
  const nodeValue = node.value;
  if (!nodeValue || next === nodeValue.id) return;
  if (!NODE_ID_PATTERN.test(next)) {
    idError.value = '仅允许字母、数字、下划线与连字符，长度 1–64';
    idText.value = nodeValue.id;
    return;
  }
  const taken = collectIds(props.schema.nodes);
  taken.delete(nodeValue.id);
  if (taken.has(next)) {
    idError.value = `id "${next}" 已被占用`;
    idText.value = nodeValue.id;
    return;
  }
  idError.value = '';
  patch({ id: next });
}

function setCommon(
  key: 'label' | 'tooltip' | 'hideLabel' | 'required' | 'disabled' | 'hidden',
  value: unknown,
): void {
  const nodeValue = node.value;
  if (!nodeValue) return;
  // patchNode 是浅合并：删除语义必须显式置 undefined 覆盖旧值（与 switchType 同一约定），缺 key 无法表达删除
  const patch = (
    value === undefined || value === '' || value === false
      ? { [key]: undefined }
      : { [key]: value }
  ) as Partial<FormNode>;
  canvas.patchNode(nodeValue.id, patch);
}

/* ---------- 表单配置：spans 由迁移器归入 form.extensions.arco ---------- */
const form = computed(() => props.schema.form);
const formArco = computed(
  () => (form.value.extensions?.['arco'] ?? {}) as JsonObject,
);

function setFormArco(key: 'labelSpan' | 'wrapperSpan', value: unknown): void {
  const nextArco: JsonObject = { ...formArco.value };
  if (typeof value !== 'number') delete nextArco[key];
  else nextArco[key] = value;
  const nextExtensions: JsonObject = {
    ...(form.value.extensions ?? {}),
    arco: nextArco,
  };
  canvas.updateFormConfig({ extensions: nextExtensions });
}
</script>

<template>
  <aside class="fb-attr-panel">
    <a-tabs v-model:active-key="activeTab" justify>
      <a-tab-pane key="form" title="表单设置">
        <a-form layout="vertical" size="small">
          <a-form-item label="布局">
            <a-select
              size="small"
              :model-value="form.layout"
              @change="
                (v: unknown) =>
                  canvas.updateFormConfig({
                    layout: v as 'vertical' | 'horizontal' | 'inline',
                  })
              "
            >
              <a-option label="垂直" value="vertical" /><a-option
                label="水平"
                value="horizontal"
              /><a-option label="行内" value="inline" />
            </a-select>
          </a-form-item>
          <a-form-item label="尺寸">
            <a-select
              :model-value="form.size ?? 'medium'"
              @change="
                (v: unknown) =>
                  canvas.updateFormConfig({
                    size: v as 'small' | 'medium' | 'large',
                  })
              "
            >
              <a-option label="medium" value="medium" /><a-option
                label="small"
                value="small"
              /><a-option label="large" value="large" />
            </a-select>
          </a-form-item>
          <a-form-item label="标签对齐">
            <a-select
              size="small"
              :model-value="form.labelAlign ?? 'left'"
              @change="
                (v: unknown) =>
                  canvas.updateFormConfig({ labelAlign: v as 'left' | 'right' })
              "
            >
              <a-option label="左" value="left" /><a-option
                label="右"
                value="right"
              />
            </a-select>
          </a-form-item>
          <template v-if="form.layout === 'horizontal'">
            <a-form-item label="标签宽度占比"
              ><a-input-number
                size="small"
                :model-value="formArco.labelSpan as number | undefined"
                :min="1"
                :max="24"
                hide-button
                @change="(v: unknown) => setFormArco('labelSpan', v)"
            /></a-form-item>
            <a-form-item label="控件宽度占比"
              ><a-input-number
                size="small"
                :model-value="formArco.wrapperSpan as number | undefined"
                :min="1"
                :max="24"
                hide-button
                @change="(v: unknown) => setFormArco('wrapperSpan', v)"
            /></a-form-item>
          </template>
        </a-form>
        <div class="fb-editor-hint">
          点击画布中的节点编辑其属性；拖拽控件可排序或放入栅格列、页签内。
        </div>
      </a-tab-pane>
      <a-tab-pane key="component" title="组件设置">
        <template v-if="node">
          <a-form layout="vertical" size="small">
            <a-divider orientation="center">基础属性</a-divider>
            <a-form-item label="组件类型">
              <a-select
                size="small"
                :model-value="node.type"
                @change="(v: unknown) => switchType(v as string)"
              >
                <a-option
                  v-for="opt in typeOptions"
                  :key="opt.type"
                  :label="opt.title ?? opt.type"
                  :value="opt.type"
                />
              </a-select>
            </a-form-item>
            <a-form-item
              label="字段标识"
              :validate-status="idError ? 'error' : undefined"
              :error="idError"
            >
              <a-input
                v-model="idText"
                size="small"
                placeholder="字母、数字、下划线与连字符"
                allow-clear
                @blur="commitId"
                @press-enter="commitId"
              />
            </a-form-item>

            <!-- 基础属性（对齐旧版）：字段标签与提示；勾选隐藏标签后提示无意义，整行隐藏 -->
            <template v-if="fieldNode">
              <a-form-item label="标签"
                ><a-input
                  size="small"
                  :model-value="fieldNode.label"
                  :placeholder="metaTitle"
                  allow-clear
                  @update:model-value="(v: string) => setCommon('label', v)"
              /></a-form-item>
              <a-form-item v-if="!fieldNode.hideLabel" label="标签提示"
                ><a-input
                  size="small"
                  :model-value="fieldNode.tooltip"
                  placeholder="悬停标签时显示的提示文字"
                  allow-clear
                  @update:model-value="(v: string) => setCommon('tooltip', v)"
              /></a-form-item>
            </template>

            <!-- 常用属性（对齐旧版）：类型专属编辑器 + 公共开关（禁用/静态隐藏为迁移统一决议，不散回各类型面板） -->
            <a-divider orientation="center">常用属性</a-divider>
            <template v-if="fieldNode">
              <FieldPropsEditor :node="fieldNode" :patch="patch" />
              <a-form-item
                class="fb-switch-row"
                :label-col-style="{ margin: 0 }"
                label="隐藏标签"
                ><a-switch
                  size="small"
                  :model-value="fieldNode.hideLabel === true"
                  @change="(v: boolean) => setCommon('hideLabel', v)"
              /></a-form-item>
              <a-form-item
                class="fb-switch-row"
                :label-col-style="{ margin: 0 }"
                label="禁用"
                ><a-switch
                  size="small"
                  :model-value="fieldNode.disabled === true"
                  @change="(v: boolean) => setCommon('disabled', v)"
              /></a-form-item>
              <a-form-item
                class="fb-switch-row"
                :label-col-style="{ margin: 0 }"
                label="静态隐藏"
                ><a-switch
                  size="small"
                  :model-value="fieldNode.hidden === true"
                  @change="(v: boolean) => setCommon('hidden', v)"
              /></a-form-item>
            </template>
            <template v-else-if="layoutNode">
              <LayoutPropsEditor :node="layoutNode" :patch="patch" />
            </template>
            <template v-else-if="displayNode">
              <DisplayPropsEditor :node="displayNode" :patch="patch" />
            </template>

            <!-- 规则校验（对齐旧版）：仅字段类显示，布局/展示不出现 -->
            <template v-if="fieldNode">
              <a-divider orientation="center">规则校验</a-divider>
              <a-form-item
                class="fb-switch-row"
                :label-col-style="{ margin: 0 }"
                label="必填"
                ><a-switch
                  size="small"
                  :model-value="fieldNode.required === true"
                  @change="(v: boolean) => setCommon('required', v)"
              /></a-form-item>
              <a-form-item label="校验规则（JSON，追加在必填之后）">
                <JsonArea
                  :value="fieldNode.rules"
                  :rows="4"
                  placeholder='[{"type":"email","message":"邮箱格式不正确"}]'
                  :commit="
                    (v) =>
                      patch({
                        rules: (v as ValidationRule[] | undefined) ?? undefined,
                      } as Partial<FormNode>)
                  "
                />
              </a-form-item>
              <a-form-item label="校验触发时机">
                <a-select
                  size="small"
                  multiple
                  :allow-search="false"
                  :model-value="triggers"
                  placeholder="留空则默认值变化时触发"
                  @change="
                    (v: unknown) =>
                      setTriggers((v as ValidationTrigger[]) ?? [])
                  "
                >
                  <a-option value="change">值变化时</a-option>
                  <a-option value="blur">失去焦点时</a-option>
                </a-select>
              </a-form-item>
            </template>
          </a-form>
        </template>
        <div v-else class="fb-editor-hint">点击画布中的节点编辑其属性</div>
      </a-tab-pane>
    </a-tabs>
  </aside>
</template>
