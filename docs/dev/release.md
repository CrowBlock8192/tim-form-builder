# 发布规范

## 版本策略

四包（core / vue / vue-arco / form-builder）使用 changesets 以 **fixed 组合**绑定同一版本号——任一包升版，四包同步升版，消费方不必对齐包间版本。

## 发布流程

```bash
pnpm changeset   # 记录一次变更（交互式选择包与版本档位）
pnpm run version # 消费 changesets：更新版本号与 CHANGELOG
pnpm release     # 构建 + 发布
```

注意：

- `version` 与 pnpm 内建命令撞名，**必须带 `run`**。
- `pnpm release` 前需本机 npm 登录（`npm login`），且 `verify:consumption` 已通过。
- changesets 的 fixed 组显式列出四包；`docs/` 为私有包不参与发布。

## 回滚

已发布的版本不可覆盖（npm 不可变）。发布后发现严重问题：修复后以 patch 版本重新发布；必要时用 `npm dist-tag` 调整 latest 指向，并在 CHANGELOG 中记录回滚说明。
