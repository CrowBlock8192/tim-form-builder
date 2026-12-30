import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 消费示例按真实接入方式构建：仅 Vue 插件，依赖全部走包入口解析，不做任何工作区别名。
// `vite --mode src`（pnpm dev:src）为日常迭代通道：工作区包别名到源码入口，改包代码即刻 HMR；
// 默认模式不变，真实产物消费验证仍由 `dev` / `build` / verify-consumption 把守。
const pkg = (name: string, entry = 'src/index.ts') =>
  fileURLToPath(new URL(`../../packages/${name}/${entry}`, import.meta.url))

// 样式子路径单列：/style.css 仅存在于产物；源码侧样式是 scss，由本示例的 vite 现场编译。
// 裸名用正则锚定全等，避免前缀误吞样式子路径。
const sourceAlias = [
  { find: '@tim-form/form-builder/style.css', replacement: pkg('form-builder', 'src/style.css') },
  { find: '@tim-form/form-builder-vue-arco/style.css', replacement: pkg('vue-arco', 'src/style.scss') },
  { find: /^@tim-form\/form-builder$/, replacement: pkg('form-builder') },
  { find: /^@tim-form\/form-builder-vue-arco$/, replacement: pkg('vue-arco') },
  { find: /^@tim-form\/form-builder-vue$/, replacement: pkg('vue') },
  { find: /^@tim-form\/form-builder-core$/, replacement: pkg('core') },
]

export default defineConfig(({ mode }) => {
  if (mode !== 'src') {
    return { plugins: [vue()] }
  }
  return {
    plugins: [vue()],
    resolve: { alias: sourceAlias },
    // 允许 dev server 读取仓库根下的包源码（Vite 亦可经 pnpm-workspace.yaml 自动发现，显式声明更稳）
    server: { fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
  }
})
