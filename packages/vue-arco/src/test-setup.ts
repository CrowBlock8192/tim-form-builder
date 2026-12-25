import { config } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'

// 组件测试注册 Arco 全量组件（与消费示例同款接入方式）
config.global.plugins = [ArcoVue]
