import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@tim/form-builder-core': fileURLToPath(new URL('../core/src/index.ts', import.meta.url)),
      '@tim/form-builder-vue': fileURLToPath(new URL('../vue/src/index.ts', import.meta.url)),
    },
  },
  test: {
    name: 'vue-arco',
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test-setup.ts'],
  },
})
