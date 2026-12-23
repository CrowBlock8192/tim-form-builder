# 代码提交规范（PC 端）

> 与 `keystone-deliver-ui` 的 commitizen + commitlint 配置对齐（2026-09-16 核对）。

## 1. Commit Message 格式

```text
<type>(<scope>): <subject>
```

- `type`：提交类型，取值为下方枚举。
- `scope`：**必填**，写模块 / 业务域，如 `qual_mgmt`、`cfg_center`、`http`。
- `subject`：中文简述，**不超过 72 字符**，**不加句号**。
- `body` / `footer`：cz 交互默认跳过，一般不写。

### 1.1 type 枚举

与 `.cz-config.js` 保持一致：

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

### 1.2 scope 规则

- commitlint 强规则：`scope-empty: never`，**scope 不允许为空**。
- scope 填写模块 / 业务域，如 `qual_mgmt`、`cfg_center`、`http`。

### 1.3 subject 规则

- 长度上限：`subjectLimit: 72`，即不超过 72 字符。
- 中文简述，**不加句号**。
- header 长度上限校验已关闭，但仍请自觉精简。

### 1.4 示例

```text
feature(qual_mgmt): 新增回弹仪试验页面
bug(personnel_mgmt): 修复考勤记录分页重复
chore(env): 切换 pzgc 生产 API 地址
```

## 2. 交互式提交

项目接入 commitizen（`cz-customizable`）。

- 推荐一律使用 `pnpm commit` 代替 `git commit`。
- 按提示依次选择 `type`、填写 `scope`、编写 `subject`，自动生成符合上述格式的 message。

```bash
pnpm commit
```

## 3. 强制现状（如实记录）

- husky 当前**只挂了 `pre-commit`**（lint-staged），**没有 `commit-msg` 钩子**。
- 因此 commitlint 规则**不会在提交时自动拦截**。
- 合规性依靠 `pnpm commit` 流程 + MR 评审保证。
- 直接 `git commit -m "xxx"` 不会被拦截，但**会过不了评审**。

## 4. 分支命名规范

| 分支 | 说明 |
| --- | --- |
| `master` | 生产环境分支，用于发布正式环境的代码，已锁，不可随意修改 |
| `stable` | 预发布分支，用于发布开发/测试环境的代码，已锁，不可随意修改 |
| `dev/功能名称` | 常规开发分支 |
| `hotfix/bug名称` | 紧急 bug 修复，需要立刻合到 `master` 分支验证 |
| `fix/bug名称` | 一般 bug 修复，如 `fix/#709-712` |
| `feat/功能名称` | 功能模块新增，用于新功能开发，时间要求较缓 |
| `refactor/功能名称` | 功能模块重构 |
| `perf/优化内容` | 用于性能优化 |

## 5. MR 评审与发布流

### 5.1 日常流转

```text
dev/* / feat/* / fix/*  →  提 MR  →  评审通过  →  合入 stable  →  随 stable 发布到开发/测试环境验证
```

### 5.2 发布生产

```text
stable 验证通过  →  合入 master  →  发布正式环境
```

### 5.3 紧急修复

```text
hotfix/* 从 master 拉出  →  修复后合回 master 验证  →  再同步 stable
```

## 6. 开发纪律

- 基于 `dev` 的分支保持独立干净，**一个分支只做一类事**。
- 每天先更新远端代码再开发。

## 7. 提交检查清单

- [ ] 是否使用 `pnpm commit` 生成提交信息。
- [ ] `type` 是否在枚举范围内。
- [ ] `scope` 是否已填写（必填，不可为空）。
- [ ] `subject` 是否为中文简述、不超过 72 字符、不加句号。
- [ ] 分支命名是否符合规范。
- [ ] 一个分支是否只做一类事。