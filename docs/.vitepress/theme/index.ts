import DefaultTheme from 'vitepress/theme'
import ArcoVue from '@arco-design/web-vue'
import '@arco-design/web-vue/dist/arco.css'
import '@tim-form/form-builder/style.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.use(ArcoVue)
  },
}
