# 迁移预期结果

> 对应 `../legacy-*.json` 经 `migrateSchema()` 应得到的输出，供步骤 06 迁移测试直接使用。规则见 `../../dev/reference/form-builder-migration-spec.md`。

| 文件 | 来源 | 预期错误 | 预期警告 |
|---|---|---|---|
| `legacy-flat-14-fields.migrated.json` | `legacy-flat-14-fields.json` | 0 | `legacy.uploadHostConfigKept` |
| `legacy-grid-2col.migrated.json` | `legacy-grid-2col.json` | 0 | 无 |
| `legacy-tab-2pane.migrated.json` | `legacy-tab-2pane.json` | 0 | 无 |

三份样例的 `formConfig.autoLabel` 均静默丢弃（无消费方）；`date-picker` 的 `valueFormat` 缺省 `'timestamp'`，按"等于默认即省略"不写入。

约定：

- 文件内容 = `MigrationResult.schema`；顶层 `_expected` 为测试断言数据，比较前需剥离。
- 测试断言：`result.ok === _expected.ok`；`JSON.stringify(result.schema) === JSON.stringify(剥离 _expected 后的文件内容)`；`result.warnings` 的 `code` 与 `path` 序列与 `_expected.warnings` 一致（顺序按文档遍历序）。
- 幂等断言：对输出再次调用 `migrateSchema()`，`schema` 不变且 `warnings` 为空。
- 缺失的样例（含真实上传值、非空联动配置、含 `rules` 字符串的历史表单）仍为阻塞项，见 `../../dev/reference/index.md` §阻塞项。
