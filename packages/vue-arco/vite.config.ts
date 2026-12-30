import { fileURLToPath, URL } from 'node:url'
import { rm } from 'node:fs/promises'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'

const src = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// 库模式：单文件 ESM、合并后的声明与独立样式入口。Vue、Arco 与工作区包外部化，由宿主 / 消费者的依赖树提供。
export default defineConfig({
  plugins: [
    vue(),
    dts({
      bundleTypes: true,
      tsconfigPath: src('./tsconfig.build.json'),
      include: ['src/**/*.ts', 'src/**/*.tsx', 'src/**/*.vue'],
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
        style: src('./src/style.scss'),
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
      // vuedraggable 为 UMD 产物，必须外部化由消费者解析其 ESM 入口，不能打包
      external: [/^vue($|\/)/, /^@arco-design\/web-vue($|\/)/, /^@tim-form\/form-builder-/, 'vuedraggable'],
    },
  },
})
