# 前端功能页面编码规范

## 1. 目的与适用范围

本规范适用于前端功能页面的开发与维护，约定页面拆分、目录结构、API 层、hooks、组件使用、弹窗调用、消息提示、样式与命名方式，保证代码结构清晰、可维护、易复用。

本项目使用 TypeScript + Vue 3 `<script setup>` + arco.design + Tailwind。与参考项目（JS 项目）不同之处（类型声明、显式导入、i18n）以本规范为准。

## 2. 基本原则

- 优先使用组件库 `arco.design` 内组件，非必要不造轮子。
- 特殊样式、组件库无法达成 UI 效果或处理成本太大的情况，可自行实现。
- 新建功能页按以下三类拆分：
  - `modals`：弹窗页面，包含详情页、新增编辑页等需要使用 `a-modal` 或 `a-drawer` 组件的页面。
  - `components`：页面内可复用组件、表格/表单片段、业务子组件等。
  - `index.vue`：功能页主页面。
- 不要把所有代码都写到主页面文件内。
- 主页面只负责页面编排、查询条件、列表状态和弹窗调用；弹窗内部状态由弹窗自身管理。
- 列表页遵循统一的模板化套路（见第 7 节），相同场景写法保持一致。
- HTTP 错误提示由请求封装层统一处理，业务层不重复弹错（见第 13 节）。
- 本项目暂不引入 i18n，页面文案直接使用中文。
- 路径统一使用正斜杠 `/`，不要使用 Windows 反斜杠 `\`；跨目录引用统一使用 `@/` 别名指向 `src`。

## 3. 目录结构

```text
src/views/<功能目录>/            # 功能目录使用小写下划线 snake_case，如 project_list/
├── index.vue                    # 主页面
├── modals/                      # 弹窗页面
│   ├── index.ts                 # 弹窗统一导出
│   ├── edit.vue                 # 新增/编辑弹窗
│   ├── config.vue               # 配置弹窗
│   ├── detail.vue               # 详情（使用 a-drawer）
│   └── import.vue               # 导入弹窗
├── components/                  # 页面内可复用组件，文件名 PascalCase
│   └── Xxx.vue
└── utils/
    └── columns.ts               # 表格列配置
```

- 一个功能页一个目录，目录名与页面业务同名（snake_case）。
- 表格列配置抽到 `utils/columns.ts`，不要内联在主页面里。
- 跨功能页复用的业务组件放全局 `src/components`，页面私有组件放页面内 `components/`。

## 4. 命名约定

- 功能页目录：小写下划线 snake_case，如 `project_list/`。
- 主页面文件固定为 `index.vue`。
- 弹窗文件使用单词或 kebab-case，如 `edit.vue`、`config.vue`、`detail.vue`。
- `components/` 下组件文件使用 PascalCase，如 `TopStat.vue`。
- 弹窗组件导出名使用 PascalCase，以 `Dialog` 结尾，如 `EditDialog`、`ConfigDialog`。
- 弹窗 `ref` 变量使用小驼峰并以 `Ref` 结尾，如 `editDialogRef`；禁止 `EditDialogRef`、`detailDialog` 等大小写混用。
- 自定义事件统一为 `onRefresh`：所有弹窗提交成功后 `emit('onRefresh')`，主页面统一监听 `@onRefresh` 并刷新列表。不要自创 `edit-callback`、`editCallBack` 等多种命名。
- 内置组件事件监听使用 kebab-case，如 `@page-change`、`@page-size-change`。
- 事件回调函数：动作类用 `handleXxx`（`handleQuery`、`handleReset`），取数类用 `getXxx`（`getTableList`），处理子组件回调的用 `onXxx`（`onRefresh`）。
- 布尔变量用 `isXxx` / `hasXxx`，如 `isEdit`、`hasMore`。
- API 函数命名见第 11 节，hooks 命名见第 12 节。

## 5. SFC 文件结构

- 块顺序固定：`<template>` → `<script setup lang="ts">` → `<style lang="scss" scoped>`。
- 无自定义样式时保留空的 `<style lang="scss" scoped></style>` 块。
- 弹窗与复用组件通过 `defineOptions({ name: 'XxxDialog' })` 声明组件名（PascalCase）；普通页面可不声明。
- Vue API 统一显式导入：`import { ref, computed, onMounted } from 'vue'`；组件、api、hooks 均显式 import，不依赖自动导入插件。
- script 内用中文行注释标注逻辑段落（`// 查询`、`// 分页`、`// 弹窗唤起`）；template 内用区块注释（`<!-- 查询条件 -->`）与结构对应。

## 6. 主页面规范

主页面负责：

- 查询条件、表格数据、分页、loading 等页面状态。
- 引入并挂载弹窗组件。
- 通过弹窗 `ref` 调用弹窗暴露的 `init` 方法。
- 监听 `@onRefresh` 回调并刷新列表。

主页面简单示例：

```html
<template>
  <div class="h-full flex flex-col gap-3">
    <!-- 列表 -->
    <a-table
      :data="tableData"
      :columns="columns"
      :loading="loading"
      :pagination="pagination"
      @page-change="handlePageChange"
      @page-size-change="handlePageSizeChange"
    >
      <template #operations="{ record }">
        <a-button type="text" size="mini" @click="() => handleDialog(editDialogRef, record)">编辑</a-button>
        <a-popconfirm content="确定要删除该条数据吗？" @ok="handleDelete(record)">
          <a-button type="text" size="mini" status="danger">删除</a-button>
        </a-popconfirm>
      </template>
    </a-table>

    <!-- 新增/编辑弹窗 -->
    <EditDialog ref="editDialogRef" @onRefresh="onRefresh" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue';
import { Message } from '@arco-design/web-vue';
import { EditDialog } from './modals';
import usePager from '@/hooks/usePager';
import { getProjectListApi, delProjectApi } from '@/api/modules/project';
import { columns } from './utils/columns';

const { loading, pagination, pageRequest } = usePager();
const editDialogRef = ref<InstanceType<typeof EditDialog> | null>(null);

// 查询参数（工厂函数便于重置）
const generateFormModel = () => ({ keyword: '', status: null });
const formModel = ref(generateFormModel());

const tableData = ref<ProjectItem[]>([]);

// 获取表格数据
const getTableList = async () => {
  const list = await pageRequest({ callback: getProjectListApi, data: { ...formModel.value } });
  tableData.value = list;
};

// 查询：重置页码后刷新
const handleQuery = async () => {
  pagination.current = 1;
  await nextTick();
  getTableList();
};

// 重置
const handleReset = () => {
  formModel.value = generateFormModel();
  handleQuery();
};

// 弹窗回调：重置页码并刷新
const onRefresh = () => {
  pagination.current = 1;
  getTableList();
};

// 弹窗唤起
const handleDialog = (dialogRef: typeof editDialogRef, row?: ProjectItem) => {
  dialogRef.value?.init(row);
};

// 删除
const handleDelete = async (row: ProjectItem) => {
  await delProjectApi(row.id);
  Message.success('删除成功');
  getTableList();
};

// 分页
const handlePageChange = async (val: number) => {
  pagination.current = val;
  await nextTick();
  getTableList();
};
const handlePageSizeChange = async (val: number) => {
  pagination.pageSize = val;
  await nextTick();
  getTableList();
};

onMounted(() => {
  getTableList();
});
</script>

<style lang="scss" scoped></style>
```

要点：

- 查询参数用 `generateFormModel()` 工厂函数 + `ref(generateFormModel())`，重置时整体重新赋值；不要逐字段清空。
- `handleQuery` 固定先把 `pagination.current` 置 1 再查询；分页/条数变更后 `await nextTick()` 再拉数据。
- 首次加载放 `onMounted` 中调用 `getTableList()`。
- 分页、loading 逻辑统一沉淀在 `src/hooks/usePager`，页面不要重复实现。

## 7. 列表页标准套路

同类列表页保持相同骨架与顺序：查询表单 → 操作按钮行（`v-permission`/新增按钮） → `a-table` → 弹窗标签。script 内顺序：`usePager()` → `generateFormModel()` → `columns` → `getTableList` → `handleQuery` / `handleReset` → 业务操作（`handleDelete` 等） → 分页回调 → 弹窗 ref 与 `handleDialog` → `onMounted`。

## 8. modals/index.ts 规范

`modals/index.ts` 用于统一导出弹窗组件，主页面从 `./modals` 导入，不直接从具体文件导入。

```ts
export { default as EditDialog } from './edit.vue';
export { default as DetailDialog } from './detail.vue';
export { default as ImportDialog } from './import.vue';
```

## 9. 弹窗页面规范

弹窗页面要求：

- 新增/编辑/配置类弹窗使用 `a-modal`；**详情类弹窗统一使用 `a-drawer`**（`modals/detail.vue`），典型配置：`width="60%"`、`:footer="false"`、`unmount-on-close`。
- 弹窗自身管理 `modalVisible`、`modalTitle`、`isEdit`、表单/详情数据等内部状态，命名固定。
- 通过 `defineExpose` 暴露 `init` 方法，供主页面调用；`init` 接收 `row` 等初始化参数并打开弹窗。
- 提交流程固定：`formRef.value?.validate()` 校验 → 失败返回 `false` 阻止关闭 → 调用 API → `Message.success(...)` → `emit('onRefresh')` → 返回 `true` 关闭。
- 取消使用默认关闭行为，不需要写 `on-before-cancel`；`:mask-closable="false"` 防止误点遮罩关闭。
- 建议设置 `unmount-on-close`，关闭后销毁弹窗内容。
- 弹窗不直接操作父页面列表，提交成功后统一 `emit('onRefresh')`。
- 表单提交前用 `cloneDeep` 克隆参数再加工，避免直接改动表单数据。

弹窗简单示例：`modals/edit.vue`

```html
<template>
  <a-modal
    v-model:visible="modalVisible"
    :title="modalTitle"
    title-align="start"
    width="50%"
    :mask-closable="false"
    :on-before-ok="handleBeforeOk"
    unmount-on-close
  >
    <a-form ref="formRef" :model="formModel" layout="vertical">
      <!-- 表单项 -->
    </a-form>
  </a-modal>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Message } from '@arco-design/web-vue';
import { cloneDeep } from 'lodash';
import type { FormInstance } from '@arco-design/web-vue';
import { addProjectApi, editProjectApi } from '@/api/modules/project';
import type { ProjectItem } from '@/api/modules/project';

defineOptions({ name: 'ProjectEditDialog' });

const emit = defineEmits<{ onRefresh: [] }>();

const modalVisible = ref(false);
const modalTitle = ref('新增');
const isEdit = ref(false);
const formRef = ref<FormInstance>();

// 初始化弹窗
const init = (row?: ProjectItem) => {
  isEdit.value = !!row;
  modalTitle.value = row ? '编辑' : '新增';
  formModel.value = row ? { ...row } : generateFormModel();
  modalVisible.value = true;
};

// 提交操作
const handleBeforeOk = async () => {
  const errors = await formRef.value?.validate();
  if (errors) return false; // 校验失败，阻止关闭
  const params = cloneDeep(formModel.value);
  try {
    if (isEdit.value) {
      await editProjectApi(params);
    } else {
      await addProjectApi(params);
    }
    Message.success(isEdit.value ? '编辑成功' : '新增成功');
    emit('onRefresh');
    return true;
  } catch (error) {
    console.log(error);
    return false;
  }
};

defineExpose({ init });
</script>

<style lang="scss" scoped></style>
```

其他弹窗细则：

- 表格行内删除确认使用 `a-popconfirm`；仅复杂的多步二次确认才使用 `Modal.confirm`。
- 弹窗引用组件（表单、描述列表）如需父级触发热重置，同样通过 `defineExpose` 暴露方法。

## 10. components 目录规范

`components` 用于存放页面内可复用的业务组件或 UI 片段，例如：

- 查询表单片段、表格片段。
- 业务选择器、上传组件、状态标签组件等。
- 复杂表单片段、详情信息块等。

要求：

- 文件名 PascalCase（`TopStat.vue`），组件通过 `defineProps` 接收数据，通过 `defineEmits` 通知父组件。
- TS 项目使用类型式声明，数组/对象默认值用工厂函数：

```ts
interface Props {
  title: string;
  data: TableRow[];
  maxSelected?: number;
}

const props = withDefaults(defineProps<Props>(), {
  maxSelected: 10,
  data: () => [],
});

const emit = defineEmits<{ change: [value: string] }>();
```

- 需要父级调用的方法通过 `defineExpose` 暴露（如选择器的 `reset()`）。
- 不在 `components` 中放置需要 `a-modal`/`a-drawer` 的弹窗页面，弹窗统一放 `modals`。
- 组件样式使用 `scoped`，避免污染全局样式。

## 11. API 层规范

- API 按模块拆分到 `src/api/modules/<模块名>.ts`，文件名与功能页目录同名（snake_case），如 `project.ts`；一个页面/资源对应一个文件。
- 函数命名：动词 + 业务名词 + `Api` 后缀。CRUD 动词收敛为 `get`（查询）、`add`（新增）、`edit`（修改）、`del`（删除）、`export`（导出），如 `getProjectListApi`、`addProjectApi`、`delProjectApi`。
- 函数体一律 `return request({ url, method, params?, data? })`；url 直接写模板字符串字面量，动态段用 `${id}`。
- 参数约定：GET 用 `params`；POST/PUT 传 body 用 `data`；分页查询固定 `(params, data)` 双参（`params` 放分页，`data` 放筛选）。
- 请求/响应的 `interface` 与 API 函数定义在同一文件内并导出，供页面引用类型。
- 每个函数写 JSDoc：中文一句话描述 + `@example` + 后端方法与路径 + `@param` 说明。

```ts
/** 新增项目 */
// @example POST /project/insert
// @param { ProjectPayload } data 项目信息
export function addProjectApi(data: ProjectPayload): Promise<ApiResponse<null>> {
  return request({ url: '/project/insert', method: 'post', data });
}

/** 删除项目 */
// @example DELETE /project/{id}
export function delProjectApi(id: string): Promise<ApiResponse<null>> {
  return request({ url: `/project/${id}`, method: 'delete' });
}
```

## 12. hooks / composables 规范

- hook 函数一律 `useXxx` 命名；文件名与函数同名（`src/hooks/usePager.ts`）。
- hook 返回**对象**而非数组，便于按名解构：`const { loading, pagination, pageRequest } = usePager();`
- 分工：
  - `src/hooks/`：页面级通用 UI/数据逻辑（分页、loading、列设置、时间查询）。
  - `src/composables/`：跨页面全局状态、生命周期型逻辑（全局骨架屏、单例）。
- 页面中反复出现的"分页 + loading + 请求回填"逻辑必须沉淀为 `usePager`，不要在每个页面手写。
- hook 内部维护 `ref`/`reactive` 状态时，注意返回值保持响应式（不要解构丢响应）。

## 13. 消息提示规范

- 统一使用 arco 的 `Message`：成功 `Message.success`、警告 `Message.warning`、失败 `Message.error`；不使用 `Notification`、`alert`。
- 固定组合：操作成功后先 `Message.success('删除成功')` 再刷新列表。
- HTTP 层错误（网络错误、后端报错、登录失效跳转）由 `request` 封装层统一 `Message.error` 并处理，业务层 `catch` 中只 `console.log`，**不要重复弹错**。
- 业务层只负责两类提示：本地校验不通过（如"请选择要操作的数据"）与提交成功提示。

## 14. 样式规范

- 布局与间距优先使用 Tailwind 原子类（`flex`、`items-center`、`justify-between`、`mb-4`、`gap-3`、`h-full` 等）；视觉细节（边框、主题色、特殊效果）写在 scoped scss 中。
- `<style lang="scss" scoped>` 必写，无样式时保留空块。
- 类命名使用 kebab-case 连字符风格（`.panel-title`、`.detail-item`），不做严格 BEM；SCSS 嵌套不超过 2–3 层。
- 穿透子组件/Arco 内部类使用 `:deep()`，不使用 `/deep/`、`::v-deep`、`>>>` 旧写法。
- 取色优先使用 Arco CSS 变量（`var(--color-bg-2)`、`rgb(var(--primary-6))`），不硬编码 hex；尺寸单位使用 px。
- 全局样式只放 `src/styles`，业务组件内不写非 scoped 样式。

## 15. 通用细则

- 图标优先使用 Arco 图标组件（`<icon-search />`、`<icon-plus />`）；特殊 svg 资源才使用 SvgIcon 组件。
- 条件渲染优先使用 `v-if`，仅在频繁切换显示状态时用 `v-show`。
- 时间处理统一使用 `dayjs`（`dayjs(val).format('YYYY-MM-DD HH:mm:ss')`），不要混用原生 Date 格式化。
- 提交/加工参数前用 `cloneDeep` 克隆，避免改动源数据。
- 常量与枚举映射使用 `as const` 对象集中定义，不要散落在组件内。

## 16. 开发检查清单

- [ ] 是否优先使用 `arco.design` 组件。
- [ ] 是否按 `index.vue`、`modals`、`components` 拆分；功能目录是否 snake_case。
- [ ] 主页面是否只保留页面编排、查询和弹窗调用逻辑。
- [ ] 查询参数是否使用 `generateFormModel()` 工厂函数；`handleQuery` 是否重置页码。
- [ ] 分页/loading 是否走 `usePager`，页面没有手写分页逻辑。
- [ ] 弹窗是否统一放在 `modals` 目录，并通过 `modals/index.ts` 导出。
- [ ] 弹窗是否通过 `defineExpose` 暴露 `init` 方法；详情是否使用 `a-drawer`。
- [ ] 主页面是否通过 `ref` 调用弹窗 `init`，而不是直接控制弹窗内部状态。
- [ ] 弹窗提交成功是否 `emit('onRefresh')`，主页面是否统一监听 `@onRefresh`。
- [ ] API 是否放 `src/api/modules/`，函数是否带 `Api` 后缀、含 JSDoc 与类型。
- [ ] 成功提示是否用 `Message.success` 且紧跟刷新；业务层没有重复弹 HTTP 错。
- [ ] 行内删除是否用 `a-popconfirm`。
- [ ] SFC 块顺序是否为 template → script → style；是否保留空样式块。
- [ ] 样式是否使用 `scoped`；布局是否用 Tailwind 原子类；穿透是否用 `:deep()`。
- [ ] 路径是否统一使用 `/` 与 `@/` 别名。
- [ ] 文件、组件、ref、事件、函数命名是否统一。
