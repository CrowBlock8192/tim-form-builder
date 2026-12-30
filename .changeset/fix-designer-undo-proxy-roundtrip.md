---
'@tim-form/form-builder-vue': patch
---

修复设计器撤销失效：宿主以深 ref 持有 Schema 并经 v-model:schema 回传时，回传的响应式代理与内部快照身份不一致，watch 误清撤销历史。现于入口处 toRaw 归一化，深 ref 与 shallowRef 宿主均可正常撤销/重做。
