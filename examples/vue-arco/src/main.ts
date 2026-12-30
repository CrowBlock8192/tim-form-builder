import { createApp } from 'vue'
import ArcoVue from '@arco-design/web-vue'
import App from './App.vue'

// Arco 样式按其接入要求由宿主引入；表单库样式从主入口的汇总样式引入
import '@arco-design/web-vue/dist/arco.css'
import '@tim-form/form-builder/style.css'

createApp(App).use(ArcoVue).mount('#app')
