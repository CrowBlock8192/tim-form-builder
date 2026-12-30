# @tim-form/form-builder-vue

## 0.0.1

### Patch Changes

- f2ff950: 首次发布：表单 Schema 协议（schemaVersion 1）、结构校验与旧格式迁移（core）；Vue 3 渲染器/设计器运行时、视图适配接口（vue）；Arco Design 适配层与默认组合 `FormDesigner` / `FormRenderer`，含选项三态编辑、上传运行时与适配器扩展命名空间声明（vue-arco / 主入口）。
- ed1e883: 修复设计器撤销失效：宿主以深 ref 持有 Schema 并经 v-model:schema 回传时，回传的响应式代理与内部快照身份不一致，watch 误清撤销历史。现于入口处 toRaw 归一化，深 ref 与 shallowRef 宿主均可正常撤销/重做。
- Updated dependencies [f2ff950]
  - @tim-form/form-builder-core@0.0.1
