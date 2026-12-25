import { defineConfig } from 'vitest/config'

// 根运行器：`pnpm test` 按包分项目执行（node 环境跑纯逻辑，happy-dom 跑组件集成）。
export default defineConfig({
  test: {
    projects: ['packages/core/vitest.config.ts', 'packages/vue/vitest.config.ts', 'packages/vue-arco/vitest.config.ts'],
  },
})
