/**
 * 协议依赖的平台类型最小声明（核心包不含 DOM lib，决议 A5）。
 * 与宿主的 lib.dom 同名全局接口按 TypeScript 语义合并；Node 20 与现代浏览器均原生提供。
 */
declare interface AbortSignal {
  readonly aborted: boolean
  throwIfAborted(): void
  addEventListener(type: 'abort', listener: () => void, options?: { once?: boolean }): void
  removeEventListener(type: 'abort', listener: () => void): void
}

declare interface File {
  readonly name: string
}
