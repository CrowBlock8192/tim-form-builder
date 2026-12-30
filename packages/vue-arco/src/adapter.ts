import { defineAdapter } from '@tim-form/form-builder-vue'

import buttonView from './views/displays/button-view.vue'
import typographyView from './views/displays/typography-view.vue'
import dividerView from './views/displays/divider-view.vue'
import gridView from './views/layouts/grid-view.vue'
import tabView from './views/layouts/tab-view.vue'
import cascaderView from './views/fields/cascader-view.vue'
import checkboxView from './views/fields/checkbox-view.vue'
import datePickerView from './views/fields/date-picker-view.vue'
import inputNumberView from './views/fields/input-number-view.vue'
import inputTagView from './views/fields/input-tag-view.vue'
import inputView from './views/fields/input-view.vue'
import radioView from './views/fields/radio-view.vue'
import rateView from './views/fields/rate-view.vue'
import selectView from './views/fields/select-view.vue'
import sliderView from './views/fields/slider-view.vue'
import switchView from './views/fields/switch-view.vue'
import textareaView from './views/fields/textarea-view.vue'
import uploadView from './views/fields/upload-view.vue'

/** Arco 适配器解释的 `extensions` 命名空间。 */
export const ARCO_NAMESPACE = 'arco'

/** 设计器编辑态扩展命名空间：选项数据源模式（静态/JSON/接口），见 OptionsList。 */
export const DATA_SOURCE_MODE_NAMESPACE = 'dataSourceMode'

/**
 * Arco Design 适配器定义：渲染器字段/布局/展示视图。
 * 设计器画布与属性面板视图在源码迁移阶段补充 `designer` / `propsEditor`。
 */
export const arcoAdapter = defineAdapter({
  name: ARCO_NAMESPACE,
  namespaces: [ARCO_NAMESPACE, DATA_SOURCE_MODE_NAMESPACE],
  views: {
    'input': { renderer: inputView },
    'textarea': { renderer: textareaView },
    'input-number': { renderer: inputNumberView },
    'input-tag': { renderer: inputTagView },
    'select': { renderer: selectView },
    'radio': { renderer: radioView },
    'checkbox': { renderer: checkboxView },
    'switch': { renderer: switchView },
    'rate': { renderer: rateView },
    'slider': { renderer: sliderView },
    'date-picker': { renderer: datePickerView },
    'cascader': { renderer: cascaderView },
    'upload': { renderer: uploadView },
    'button': { renderer: buttonView },
    'typography': { renderer: typographyView },
    'divider': { renderer: dividerView },
    'grid': { renderer: gridView },
    'tab': { renderer: tabView },
  },
})
