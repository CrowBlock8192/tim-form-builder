# 测试与质量

## 类型检查

```bash
pnpm typecheck
```

逐包串行执行：core 用 `tsc --noEmit`（纯 TS 无组件），vue / vue-arco / form-builder 用 `vue-tsc --noEmit`。提交前必须全绿。

## 单元与组件测试

```bash
pnpm test
```

Vitest 按包分项目（`vitest.config.ts` 汇总各包配置），组件测试基于 `@vue/test-utils` + `happy-dom`。改行为的提交必须带测试；修 bug 先写复现测试再修。

## 消费验证

```bash
pnpm build
pnpm verify:consumption
```

独立于工作区的真实消费口径：打包产物 → 在工作区外安装 → 逐项检查包入口解析、类型声明、样式文件与包内容清单。发布前必须通过——它模拟的是终端用户 `pnpm add @tim-form/form-builder` 之后的世界。

## 文档站验证

```bash
pnpm docs:dev   # 本地走查 demo 交互
pnpm docs:build # 死链检查 + SSG 构建门禁
```

文档站的 demo 直接消费包源码，包的破坏性改动会在文档站构建/走查时暴露。
