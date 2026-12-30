import { fileURLToPath, URL } from 'node:url'
import { rm } from 'node:fs/promises'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'

const src = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// 库模式：单文件 ESM、合并后的声明与汇总样式。主包只做转发与汇总，框架、UI 与工作区包全部外部化。
export default defineConfig({
  plugins: [
    dts({
      bundleTypes: true,
      tsconfigPath: src('./tsconfig.build.json'),
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts'],
      // 样式入口没有对应 TS 模块：插件会写一个空 style.d.ts 并据此跳过该入口的声明打包，
      // 不能用 beforeWriteFile 拦截（会导致跳过失效而报 api-extractor 找不到文件），改在完成后清理
      afterBuild: () => rm(src('./dist/style.d.ts'), { force: true }),
    }),
  ],
  build: {
    lib: {
      entry: {
        index: src('./src/index.ts'),
        style: src('./src/style.css'),
      },
      formats: ['es'],
      // 函数形式需带扩展名；style 入口的样式产物按入口名输出为 style.css
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    outDir: 'dist',
    // 样式作为独立入口产出 dist/style.css，需要开启 CSS 代码分割（库模式默认关闭且禁止 CSS 入口）
    cssCodeSplit: true,
    sourcemap: true,
    minify: false,
    target: 'es2020',
    emptyOutDir: true,
    rollupOptions: {
      external: [/^vue($|\/)/, /^@arco-design\/web-vue($|\/)/, /^@tim-form\/form-builder-/],
    },
  },
})
