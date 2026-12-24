import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 消费示例按真实接入方式构建：仅 Vue 插件，依赖全部走包入口解析，不做任何工作区别名。
export default defineConfig({
  plugins: [vue()],
})
