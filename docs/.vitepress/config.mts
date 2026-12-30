import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitepress'

// 工作区包源码入口（demo 免构建直连：改 packages/** 即刻热更，与 examples 的 dev:src 同款思路）
const pkg = (name: string, entry = 'src/index.ts') =>
  fileURLToPath(new URL(`../../packages/${name}/${entry}`, import.meta.url))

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
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` }]],
  // 内部工作文档（迁移计划/AI 提示词/工作记录/分析资料与 fixtures）不作为站点页面发布
  srcExclude: ['plan/**', 'prompt/**', 'superpowers/**', 'analyze/**'],
  lastUpdated: true,

  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '使用指南', link: '/guide/introduction' },
      { text: '开发文档', link: '/dev/setup' },
    ],

    sidebar: {
      '/guide/': [
        {
          text: '开始',
          items: [
            { text: '简介', link: '/guide/introduction' },
            { text: '安装', link: '/guide/installation' },
            { text: '快速上手', link: '/guide/quickstart' },
          ],
        },
        {
          text: '核心功能',
          items: [
            { text: '设计器', link: '/guide/designer' },
            { text: '渲染器', link: '/guide/renderer' },
          ],
        },
        {
          text: '参考',
          items: [
            { text: 'Schema 协议', link: '/guide/schema' },
            { text: '内置字段', link: '/guide/fields' },
          ],
        },
      ],
      '/dev/': [
        {
          text: '开发指南',
          items: [
            { text: '环境搭建', link: '/dev/setup' },
            { text: '包架构', link: '/dev/architecture' },
            { text: '开发规范', link: '/dev/dev-standard' },
            { text: '测试与质量', link: '/dev/testing' },
            { text: '发布规范', link: '/dev/release' },
          ],
        },
        {
          text: '参考资料',
          items: [
            { text: '文档地图', link: '/dev/reference/' },
            { text: 'Schema 规范', link: '/dev/reference/form-builder-schema-spec' },
            { text: 'API 契约', link: '/dev/reference/form-builder-api-contract' },
            { text: '迁移规范', link: '/dev/reference/form-builder-migration-spec' },
            { text: '兼容性', link: '/dev/reference/form-builder-compatibility' },
            { text: '能力矩阵', link: '/dev/reference/form-builder-capability-matrix' },
            { text: '依赖审计', link: '/dev/reference/form-builder-dependency-audit' },
            { text: '上传联动', link: '/dev/reference/form-builder-upload-linkage' },
          ],
        },
      ],
    },

    outline: [2, 3],
    socialLinks: [
      {
        icon: {
          svg: '<svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M511.6 76.3C264.3 76.2 63.9 276.6 63.8 523.9 63.6 771.2 264 971.6 511.3 971.7c247.3.1 447.7-200.3 447.8-447.6 0-247.3-200.4-447.7-447.5-447.8zm.5 821.2c-205.9-.1-372.8-167-372.7-372.9.1-205.9 167-372.7 372.9-372.7 205.9.1 372.7 167 372.7 372.8-.1 205.9-167 372.8-372.9 372.8z"/></svg>',
        },
        link: 'https://github.com/CrowBlock8192/tim-form-builder',
      },
    ],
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

  vite: {
    // sass 2.x 已移除 legacy render() API，vitepress 内置 vite 5.4 默认走 legacy，须显式切现代 API
    css: { preprocessorOptions: { scss: { api: 'modern' } } },
    resolve: {
      alias: [
        // 样式子路径单列：/style.css 仅存在于产物；源码侧样式是 scss/css，由 docs 的 vite 现场编译。
        // 裸名用正则锚定全等，避免前缀误吞样式子路径。
        { find: '@tim-form/form-builder/style.css', replacement: pkg('form-builder', 'src/style.css') },
        { find: '@tim-form/form-builder-vue-arco/style.css', replacement: pkg('vue-arco', 'src/style.scss') },
        { find: /^@tim-form\/form-builder$/, replacement: pkg('form-builder') },
        { find: /^@tim-form\/form-builder-vue-arco$/, replacement: pkg('vue-arco') },
        { find: /^@tim-form\/form-builder-vue$/, replacement: pkg('vue') },
        { find: /^@tim-form\/form-builder-core$/, replacement: pkg('core') },
      ],
      // 防 vue / arco 双实例（docs 外壳与 demo 组件各有一份解析上下文）
      dedupe: ['vue', '@arco-design/web-vue'],
    },
    // 允许 dev server 读取仓库根下的包源码；端口避开示例工程的 5173
    server: { fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] }, port: 5274 },
    // SSG pass 保险丝：强制进 bundle，避免 Node 侧解析 workspace 链接包的 peer 出问题
    ssr: {
      noExternal: [
        '@tim-form/form-builder',
        '@tim-form/form-builder-vue',
        '@tim-form/form-builder-vue-arco',
        '@tim-form/form-builder-core',
        'vue',
        '@arco-design/web-vue',
      ],
    },
  },
})
