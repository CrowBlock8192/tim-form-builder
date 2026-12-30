import { defineConfig } from 'vitepress'

// 部署到子路径时设置环境变量，如：DOCS_BASE=form-docs pnpm docs:build
// 规范化：'form-docs' / '/form-docs' / '/form-docs/' 统一为 '/form-docs/'；不设置则默认根路径 /
// 注意：Git Bash 下值以 '/' 开头会被 MSYS 转成 Windows 路径（如 D:/Git/form-docs/），
// 推荐用不带前导斜杠的写法，或加前缀 MSYS_NO_PATHCONV=1 / MSYS2_ENV_CONV_EXCL=DOCS_BASE
function normalizeBase(raw) {
  if (!raw) return '/'
  let base = raw.trim()
  if (!base.startsWith('/')) base = `/${base}`
  if (!base.endsWith('/')) base = `${base}/`
  return base
}

const base = normalizeBase(process.env.DOCS_BASE)

export default defineConfig({
  lang: 'zh-CN',
  title: 'TIM FormBuilder',
  description: '表单设计器与渲染器 npm 工程（Vue 3 + Arco Design 首发 monorepo）',
  base,
  ignoreDeadLinks: false,
  // 内部工作文档（迁移计划/AI 提示词/工作记录/分析资料与 fixtures）不作为站点页面发布
  srcExclude: ['plan/**', 'prompt/**', 'superpowers/**', 'analyze/**'],
  lastUpdated: true,

  themeConfig: {
    nav: [{ text: '首页', link: '/' }],

    outline: [2, 3],
    footer: {
      message: '基于 <a href="https://opensource.org/licenses/MIT" target="_blank" rel="noopener">MIT 许可</a>发布',
      copyright: 'Copyright © 2026 TIM FormBuilder',
    },
    docFooter: { prev: '上一篇', next: '下一篇' },
    lastUpdated: { text: '最后更新于' },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '菜单',
    darkModeSwitchLabel: '主题',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',

    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
          modal: {
            noResultsText: '没有找到结果',
            resetButtonTitle: '清除查询',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
          },
        },
      },
    },
  },
})
