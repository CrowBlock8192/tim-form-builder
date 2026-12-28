import pluginVue from 'eslint-plugin-vue'
import tsParser from '@typescript-eslint/parser'

/**
 * 仓库 ESLint 配置（flat config，ESLint 10）：
 * - Vue 3 规则集（flat/essential）：多根模板合法
 * - `.vue` 脚本与 `.ts` 经 @typescript-eslint/parser 解析（TS strict 工程）
 * - essential 为最小编译级检查集，风格类规则暂不引入（格式交给既有约定）
 */
export default [
  { ignores: ['**/dist/**', '**/release/**', '**/coverage/**', 'node_modules/**'] },
  ...pluginVue.configs['flat/essential'],
  {
    rules: {
      // 模板表达式大量使用 TS 联合类型（`as number | undefined`），规则的文本匹配会把 `|` 误判为 Vue 2 过滤器
      'vue/no-deprecated-filter': 'off',
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tsParser,
        extraFileExtensions: ['.vue'],
        sourceType: 'module',
      },
    },
  },
  {
    files: ['packages/**/src/**/*.ts'],
    languageOptions: {
      parser: tsParser,
      sourceType: 'module',
    },
  },
]
