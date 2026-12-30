<script setup lang="ts">
import { computed } from 'vue';
import type { FormNode, LayoutNode } from '@tim-form/form-builder-vue';

/** 布局类型专属编辑器：栅格列（span / 增删）与标签页页签（标题 / 增删）。 */
const props = defineProps<{
  node: LayoutNode;
  patch: (partial: Partial<FormNode>) => void;
}>();

const p = computed(() => (props.node.props ?? {}) as Record<string, unknown>);

function setProp(key: string, value: unknown): void {
  const next = { ...p.value };
  if (value === undefined || value === '') delete next[key];
  else next[key] = value;
  props.patch({ props: next } as Partial<FormNode>);
}

function setRegions(regions: LayoutNode['regions']): void {
  props.patch({ regions } as Partial<FormNode>);
}

function setSpan(i: number, span: unknown): void {
  setRegions(
    props.node.regions.map((r, ri) =>
      ri === i ? { ...r, span: typeof span === 'number' ? span : r.span } : r,
    ),
  );
}

function setLabel(i: number, label: string): void {
  setRegions(
    props.node.regions.map((r, ri) => (ri === i ? { ...r, label } : r)),
  );
}

function addColumn(): void {
  const used = props.node.regions.reduce((sum, r) => sum + (r.span ?? 0), 0);
  const span = Math.max(1, 24 - used);
  setRegions([
    ...props.node.regions,
    { id: `${props.node.id}-r${props.node.regions.length}`, span, nodes: [] },
  ]);
}

function removeRegion(i: number): void {
  if (props.node.regions.length <= 1) return;
  setRegions(props.node.regions.filter((_, ri) => ri !== i));
}
</script>

<template>
  <template v-if="node.type === 'grid'">
    <a-form-item label="列间距"
      ><a-input-number
        size="small"
        :model-value="(p.gutter as number | undefined) ?? 16"
        :min="0"
        @change="(v: unknown) => setProp('gutter', v)"
    /></a-form-item>
    <a-form-item label="垂直对齐">
      <a-select
        size="small"
        :model-value="(p.align as string | undefined) ?? 'stretch'"
        @change="(v: unknown) => setProp('align', v)"
      >
        <a-option label="stretch" value="stretch" /><a-option
          label="top"
          value="top"
        /><a-option label="middle" value="middle" /><a-option
          label="bottom"
          value="bottom"
        /><a-option label="baseline" value="baseline" />
      </a-select>
    </a-form-item>
    <a-form-item label="水平分布">
      <a-select
        size="small"
        :model-value="(p.justify as string | undefined) ?? 'start'"
        @change="(v: unknown) => setProp('justify', v)"
      >
        <a-option label="start" value="start" /><a-option
          label="center"
          value="center"
        /><a-option label="end" value="end" /><a-option
          label="space-around"
          value="space-around"
        /><a-option label="space-between" value="space-between" />
      </a-select>
    </a-form-item>
    <a-form-item label="列管理">
      <div class="flex flex-col">
        <div
          v-for="(region, i) in node.regions"
          :key="region.id"
          class="fb-editor-row"
        >
          <span class="fb-editor-row__label">列 {{ i + 1 }}</span>
          <a-input-number
            size="small"
            :model-value="region.span ?? 24"
            :min="1"
            :max="24"
            @change="(v: unknown) => setSpan(i, v)"
          />
          <a-button
            size="mini"
            status="danger"
            :disabled="node.regions.length <= 1"
            @click="removeRegion(i)"
            >删</a-button
          >
        </div>
        <a-button size="mini" long class="fb-editor-row__add" @click="addColumn"
          >添加列（占满剩余宽度）</a-button
        >
      </div>
    </a-form-item>
  </template>

  <template v-else-if="node.type === 'tab'">
    <a-form-item label="页签管理">
      <div class="flex flex-col">
        <div
          v-for="(region, i) in node.regions"
          :key="region.id"
          class="fb-editor-row"
        >
          <a-input
            size="small"
            :model-value="region.label"
            @change="(v: string) => setLabel(i, v)"
          />
          <a-button
            size="mini"
            status="danger"
            :disabled="node.regions.length <= 1"
            @click="removeRegion(i)"
            >删</a-button
          >
        </div>
        <a-button
          size="mini"
          long
          class="fb-editor-row__add"
          @click="
            setRegions([
              ...node.regions,
              {
                id: `${node.id}-r${node.regions.length}`,
                label: `Tab ${node.regions.length + 1}`,
                nodes: [],
              },
            ] as LayoutNode['regions'])
          "
        >
          添加页签
        </a-button>
      </div>
    </a-form-item>
  </template>
</template>
