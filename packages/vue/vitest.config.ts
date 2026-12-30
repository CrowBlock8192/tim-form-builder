import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

// 测试直接指向各包源码（非 dist），断言的是当前实现。
export default defineConfig({
  resolve: {
    alias: {
      '@tim-form/form-builder-core': fileURLToPath(new URL('../core/src/index.ts', import.meta.url)),
    },
  },
  test: {
    name: 'vue',
    // composable 经宿主组件挂载测试（provide 需要 setup 上下文），与 vue-arco 同用 happy-dom
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
  },
})
