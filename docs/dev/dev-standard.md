# 开发规范

## 分支命名

| 分支 | 说明 |
| --- | --- |
| `main` | 默认分支 |
| `dev/功能名称` | 常规开发分支 |
| `feat/功能名称` | 功能模块新增 |
| `fix/bug名称` | 一般 bug 修复，如 `fix/#709-712` |
| `hotfix/bug名称` | 紧急修复 |
| `refactor/功能名称` | 功能模块重构 |
| `perf/优化内容` | 性能优化 |

一个分支只做一类事，保持独立干净。

## Commit Message 格式

```text
<type>(<scope>): <subject>
```

- `type`：提交类型，取值见下表。
- `scope`：**必填**，写模块 / 业务域，如 `core`、`vue-arco`、`docs-site`。
- `subject`：中文简述，不超过 72 字符，不加句号。

### type 枚举

| type | 含义 |
| --- | --- |
| `feature` | 新功能 |
| `bug` | 测试反馈 bug 列表中的 bug 号 |
| `fix` | 缺陷修复 |
| `ui` | 界面 / 样式调整 |
| `docs` | 文档 |
| `style` | 代码格式（不影响逻辑） |
| `perf` | 性能优化 |
| `refactor` | 重构（既非新增也非修复） |
| `release` | 发布 |
| `deploy` | 部署相关 |
| `test` | 测试相关 |
| `chore` | 构建过程或辅助工具变动 |
| `revert` | 回滚 |
| `build` | 打包 |
| `merge` | 分支合并（仅 commitlint 允许，cz 菜单不出现） |

### 示例

```text
feature(designer): 新增栅格布局支持
fix(renderer): 修复上传字段服务未注入提示
docs(docs-site): 补充渲染器教学页
```

## 提交流程

项目接入 commitizen（`cz-customizable`），推荐用 `pnpm commit` 交互式生成合规 message。直接 `git commit -m` 不会被拦截，但过不了评审。

提交检查清单：

- [ ] `type` 在枚举范围内
- [ ] `scope` 已填写且不为空
- [ ] `subject` 为中文简述、不超过 72 字符、不加句号
- [ ] 分支命名符合规范
- [ ] 一个分支只做一类事
