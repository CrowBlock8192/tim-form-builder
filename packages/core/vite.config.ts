import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'

// 库模式：单文件 ESM 与合并后的声明。core 无运行时依赖，无需外部化。
export default defineConfig({
  plugins: [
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
  },
})
