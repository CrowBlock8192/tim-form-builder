/** 宽度样式：纯数字按 px 处理（旧面板承诺"不带单位默认 px"）。 */
export function widthStyle(value: unknown): { width: string } | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined
  const width = /^\d+(\.\d+)?$/.test(value.trim()) ? `${value.trim()}px` : value.trim()
  return { width }
}
