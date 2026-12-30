import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'

// 库模式：单文件 ESM 与合并后的声明。Vue、vuedraggable 与工作区包外部化，由宿主 / 消费者的依赖树提供。
export default defineConfig({
  plugins: [
    vue(),
    dts({
      bundleTypes: true,
      tsconfigPath: fileURLToPath(new URL('./tsconfig.build.json', import.meta.url)),
      include: ['src/**/*'],
      exclude: ['src/**/*.test.ts'],
    }),
  ],
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      formats: ['es'],
      fileName: 'index',
    },
    outDir: 'dist',
    sourcemap: true,
    minify: false,
    target: 'es2020',
    emptyOutDir: true,
    rollupOptions: {
      external: [/^vue($|\/)/, 'vuedraggable', /^@tim-form\/form-builder-/],
    },
  },
})
