import type { DataSourceSpec, JsonObject, JsonValue } from '../schema/types.js'
import { LegacyIssueCode, isNum, isObj, isScalar, type Dict, type MigrateState } from './codes.js'
import { mapOptions } from './rules.js'
import { warning } from '../schema/issues.js'

const RANGE_MODE = /^(date|week|month|quarter|year)-range$/
const DATE_MODES = ['date', 'week', 'month', 'quarter', 'year']
const BUTTON_VARIANTS = ['primary', 'secondary', 'outline', 'dashed', 'text']
const TYPO_VARIANTS = ['primary', 'secondary', 'success', 'warning', 'danger']
const UPLOAD_HOST_KEYS = ['dataSourceType', 'requestMethod', 'actionPrefix', 'action', 'customHeaders', 'customData', 'headers', 'data', 'hasToken', 'withCookie', 'autoDelete']

export interface PropsResult {
  props?: JsonObject
  source?: DataSourceSpec
  rangeMode: boolean
  checkedValue?: JsonValue
  defaultChecked: boolean
}

/** 按类型把旧 `config` 映射为 `props` / `source`；写入 `consumed` 以便识别未知的键。 */
export function mapProps(type: string, config: Dict, path: string, s: MigrateState, legacy: Dict, arco: Dict, consumed: Set<string>): PropsResult {
  const props: Dict = {}
  const res: PropsResult = { rangeMode: false, defaultChecked: config.defaultChecked === true }
  const take = (...keys: string[]) => {
    for (const k of keys) {
      consumed.add(k)
      if (config[k] !== undefined) props[k] = config[k]
    }
  }
  const skip = (...keys: string[]) => keys.forEach((k) => consumed.add(k))

  switch (type) {
    case 'input':
      take('placeholder', 'maxLength', 'clearable', 'width', 'readonly', 'showWordLimit')
      if (config.prefix !== undefined) arco.prepend = config.prefix as JsonValue
      if (config.suffix !== undefined) arco.append = config.suffix as JsonValue
      skip('prefix', 'suffix')
      break
    case 'textarea':
      take('placeholder', 'maxLength', 'clearable', 'width', 'readonly', 'showWordLimit')
      if (isNum(config.minRows) && config.minRows > 0 && config.minRows !== 2) props.minRows = config.minRows
      if (isNum(config.maxRows) && config.maxRows > 0 && config.maxRows !== 5) props.maxRows = config.maxRows
      skip('minRows', 'maxRows')
      break
    case 'input-number':
      take('min', 'max', 'step', 'precision', 'placeholder', 'suffix', 'width', 'readonly')
      if (config.allowClear !== undefined) props.clearable = config.allowClear
      skip('allowClear')
      break
    case 'input-tag':
      take('placeholder', 'width', 'readonly')
      if (isNum(config.limit) && config.limit > 0) props.maxTagCount = config.limit
      if (config.allowClear !== undefined) props.clearable = config.allowClear
      skip('limit', 'allowClear')
      break
    case 'select':
      take('placeholder', 'allowCreate', 'allowSearch', 'width')
      if (isNum(config.limit) && config.limit > 1) props.multiple = true
      if (config.allowClear !== undefined) props.clearable = config.allowClear
      skip('limit', 'allowClear')
      break
    case 'radio':
    case 'checkbox':
      take('direction')
      if (type === 'checkbox') take('width')
      skip('type')
      break
    case 'switch':
      if (config.checkedValue !== undefined) {
        if (isScalar(config.checkedValue)) res.checkedValue = props.checkedValue = config.checkedValue
        else s.warnings.push(warning(`${path}/config/checkedValue`, LegacyIssueCode.SwitchValueDropped, 'checkedValue 不是标量，已丢弃'))
      }
      skip('checkedValue', 'defaultChecked')
      break
    case 'rate':
      take('count', 'allowHalf', 'size', 'readonly')
      break
    case 'slider':
      take('min', 'max', 'step', 'showSteps', 'width')
      if (isObj(config.marks) && Object.keys(config.marks).length) props.marks = config.marks as JsonValue
      if (config.range) s.warnings.push(warning(`${path}/config/range`, LegacyIssueCode.SliderRangeUnsupported, '滑块 range 模式首版不支持'))
      skip('marks', 'range')
      break
    case 'date-picker': {
      const mode = typeof config.mode === 'string' ? config.mode : 'date'
      if (RANGE_MODE.test(mode)) {
        res.rangeMode = true
        props.range = true
        props.mode = mode.replace(/-range$/, '')
      } else if (DATE_MODES.includes(mode)) props.mode = mode
      else props.mode = 'date'
      if (props.mode === 'date') delete props.mode
      take('showTime', 'format', 'placeholder', 'valueFormat', 'width', 'readonly')
      if (config.allowClear !== undefined) props.clearable = config.allowClear
      skip('mode', 'allowClear')
      break
    }
    case 'cascader':
      take('placeholder')
      if (isNum(config.limit) && config.limit > 1) props.multiple = true
      if (config.strict === true) props.checkStrictly = true
      if (config.allowClear !== undefined) props.clearable = config.allowClear
      skip('limit', 'strict', 'allowClear')
      break
    case 'upload': {
      if (config.widgetType !== 'picture') props.listType = 'text'
      if (isNum(config.limit) && config.limit > 0) {
        props.multiple = true
        props.limit = config.limit
      }
      skip('limit')
      const accept: unknown = config.accept
      if (Array.isArray(accept)) {
        const fixed = accept.map((a) => (a === '.xlsx' ? '.docx' : a))
        if (fixed.some((a, i) => a !== accept[i])) {
          s.warnings.push(warning(`${path}/config/accept`, LegacyIssueCode.AcceptMismatch, '已将 .xlsx 修正为 .docx（旧选项表标签错误），请核对'))
        }
        if (fixed.length) props.accept = fixed as JsonValue
      } else if (typeof accept === 'string' && accept) props.accept = [accept] as JsonValue
      take('name', 'draggable', 'tip')
      const host: Dict = {}
      for (const k of UPLOAD_HOST_KEYS) {
        consumed.add(k)
        if (config[k] !== undefined) host[k] = config[k]
      }
      if (Object.keys(host).length) {
        legacy.upload = host as JsonValue
        s.warnings.push(warning(`${path}/extensions/legacy/upload`, LegacyIssueCode.UploadHostConfigKept, '上传宿主相关配置已转入 extensions.legacy.upload，由 services.upload 接管'))
      }
      if (config.dataSourceType === 'remote') s.warnings.push(warning(`${path}/config/dataSourceType`, LegacyIssueCode.UploadRemoteUnsupported, '远程直传首发不支持，请在 services.upload 内实现'))
      skip('widgetType', 'accept')
      break
    }
    case 'button':
      if (typeof config.type === 'string' && BUTTON_VARIANTS.includes(config.type)) props.variant = config.type
      take('status', 'shape', 'size')
      skip('type')
      break
    case 'typography':
      if (typeof config.type === 'string' && TYPO_VARIANTS.includes(config.type)) props.variant = config.type
      skip('type')
      break
    case 'divider':
      take('orientation')
      if (config.type !== undefined) props.lineType = config.type
      skip('type')
      break
    default:
      break
  }
  if (Object.keys(props).length) res.props = props as JsonObject
  return res
}

/** 数据源映射：static / json / remote / variable（规范 §3）。 */
export function mapSource(config: Dict, path: string, s: MigrateState, legacy: Dict, consumed: Set<string>): DataSourceSpec | undefined {
  consumed.add('dataSourceType')
  consumed.add('remoteSearchMethod')
  const kind = config.dataSourceType
  const data = isObj(config.data) ? config.data : {}
  if (kind === 'remote' || kind === 'variable') {
    consumed.add('data')
    legacy.dataSource = { kind, data: data as JsonValue }
    s.warnings.push(warning(`${path}/config/dataSourceType`, LegacyIssueCode.LinkageUnsupported, `数据源类型 "${kind}" 无运行时实现，已保留到 extensions.legacy.dataSource`))
    return undefined
  }
  if (kind === 'json') {
    consumed.add('data')
    const raw = (data as Dict).static
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      return { kind: 'static', options: mapOptions(parsed) }
    } catch {
      s.errors.push({ severity: 'error', path: `${path}/config/data/static`, code: LegacyIssueCode.JsonUnparsable, message: 'dataSourceType 为 json 但内容不是合法 JSON' })
      return undefined
    }
  }
  if (Array.isArray((data as Dict).static)) {
    consumed.add('data')
    return { kind: 'static', options: mapOptions((data as Dict).static) }
  }
  if (isObj(config.data)) consumed.add('data')
  return undefined
}
