#!/usr/bin/env node
/**
 * 独立包消费验证（docs/plan/06-quality-ci-design.md §4.3）：
 * 构建产物打包为本地压缩包，在工作区外的临时消费目录安装，
 * 验证根入口、style.css、类型导入、核心独立导入与 peer 范围，
 * 审查包内容无宿主别名、无源码/测试泄漏；验证通过后清理临时目录。
 *
 * 前置：先执行 `pnpm build` 生成各包 dist。失败时保留临时目录供排查。
 */
import { spawnSync } from 'node:child_process'

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PACKAGES = [
  '@tim-form/form-builder-core',
  '@tim-form/form-builder-vue',
  '@tim-form/form-builder-vue-arco',
  '@tim-form/form-builder',
]
/** 包名 → 工作区目录（目录名与包名尾段不一致）。 */
const PACKAGE_DIRS = {
  '@tim-form/form-builder-core': 'core',
  '@tim-form/form-builder-vue': 'vue',
  '@tim-form/form-builder-vue-arco': 'vue-arco',
  '@tim-form/form-builder': 'form-builder',
}
const HOST_DEPS = { 'vue': '~3.3.13', '@arco-design/web-vue': '~2.59.0' }

/** @type {string[]} */
const failures = []
const check = (name, ok, detail = '') => {
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail && !ok ? ` — ${detail}` : ''}`)
  if (!ok) failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

const run = (cmd, args, cwd) => {
  // Windows 下 pnpm 等为 .cmd 需经 shell；参数拼接为单串以避免 DEP0190（参数均来自脚本内部常量）
  const win = process.platform === 'win32'
  const command = win ? `${cmd} ${args.map((a) => (a.includes(' ') ? `"${a}"` : a)).join(' ')}` : cmd
  const r = spawnSync(command, win ? [] : args, { cwd, encoding: 'utf8', shell: win })
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} 失败（cwd=${cwd}）：\n${r.stdout}\n${r.stderr}`)
  return r.stdout
}

// ---- 0. 前置：各包 dist 必须已构建 ----
for (const name of PACKAGES) {
  const dir = path.join(ROOT, 'packages', PACKAGE_DIRS[name])
  if (!fs.existsSync(path.join(dir, 'dist', 'index.js'))) {
    console.error(`缺少 ${name} 的构建产物（dist/index.js），请先执行 pnpm build`)
    process.exit(1)
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fb-consumption-'))
console.log(`消费验证目录：${tmp}\n`)

try {
  // ---- 1. 四包生成本地压缩包 ----
  const packsDir = path.join(tmp, 'packs')
  fs.mkdirSync(packsDir)
  /** @type {Record<string, string>} 包名 → tgz 路径 */
  const tgz = {}
  for (const name of PACKAGES) {
    const dir = path.join(ROOT, 'packages', PACKAGE_DIRS[name])
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
    const file = `${name.replaceAll('@', '').replaceAll('/', '-')}-${manifest.version}.tgz`
    run('pnpm', ['pack', '--pack-destination', packsDir], dir)
    const dest = path.join(packsDir, file)
    check(`打包 ${name}`, fs.existsSync(dest), `${dest} 不存在`)
    tgz[name] = dest
  }
  if (failures.length > 0) throw new Error('打包阶段失败')

  // ---- 2. 临时消费工程：安装全部内部包与宿主依赖 ----
  fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({
    name: 'fb-consumption-check',
    private: true,
    type: 'module',
    dependencies: {
      // 相对路径的 file: 依赖（Windows 绝对路径在 pnpm 下解析不稳定）
      ...Object.fromEntries(PACKAGES.map((name) => [name, `file:packs/${path.basename(tgz[name])}`])),
      ...HOST_DEPS,
    },
    devDependencies: { typescript: '~5.9.3' },
  }, null, 2))
  // 压缩包内部互依（workspace:* 打包后为 0.0.0）同样钉到本地压缩包，避免 pnpm 去 registry 解析。
  // pnpm 10+ 的 overrides 位于 pnpm-workspace.yaml（package.json 的 pnpm 字段已废弃）
  fs.writeFileSync(path.join(tmp, 'pnpm-workspace.yaml'), [
    'overrides:',
    ...PACKAGES.map((name) => `  '${name}': "file:packs/${path.basename(tgz[name])}"`),
  ].join('\n'))
  run('pnpm', ['install', '--no-frozen-lockfile', '--prefer-offline'], tmp)
  console.log('  ✓ 依赖安装完成（含 peer：vue / @arco-design/web-vue）')

  // ---- 3. 运行时冒烟：公共入口与核心独立导入 ----
  const smoke = (label, specifier, exports) => {
    const code = `import('${specifier}').then(m => { const missing = ${JSON.stringify(exports)}.filter(k => !(k in m)); if (missing.length) throw new Error('缺导出: ' + missing); console.log('ok') }).catch(e => { console.error(e.message); process.exit(1) })`
    const r = spawnSync('node', ['--input-type=module', '--eval', code], { cwd: tmp, encoding: 'utf8' })
    check(`运行时导入 ${label}`, r.status === 0, (r.stdout + r.stderr).trim())
  }
  smoke('核心独立导入（无 Vue 依赖）', '@tim-form/form-builder-core', ['validateSchema', 'SchemaIssueCode', 'ValidationCode', 'builtinTypes'])
  smoke('Vue 集成层', '@tim-form/form-builder-vue', ['defineAdapter', 'useFormRenderer', 'useFormDesigner'])
  smoke('Arco 适配器', '@tim-form/form-builder-vue-arco', ['FormDesigner', 'FormRenderer', 'arcoAdapter'])
  smoke('根入口', '@tim-form/form-builder', ['FormDesigner', 'FormRenderer', 'validateSchema', 'SchemaIssueCode'])

  // ---- 4. 样式产物 ----
  for (const name of ['@tim-form/form-builder', '@tim-form/form-builder-vue-arco']) {
    const css = path.join(tmp, 'node_modules', name, 'dist', 'style.css')
    check(`${name}/dist/style.css 存在且非空`, fs.existsSync(css) && fs.statSync(css).size > 0)
  }

  // ---- 5. 类型解析：消费工程内以 tsc --noEmit 验证入口/类型/样式声明 ----
  const tscBin = path.join(tmp, 'node_modules', 'typescript', 'bin', 'tsc')
  fs.writeFileSync(path.join(tmp, 'consumer.ts'), `import { FormDesigner, FormRenderer, validateSchema, type FormSchema, type ValidationIssue } from '@tim-form/form-builder'
import { validateSchema as coreValidate, type FormSchema as CoreSchema } from '@tim-form/form-builder-core'
import { defineAdapter, type AdapterDefinition } from '@tim-form/form-builder-vue'
import { arcoAdapter, ARCO_NAMESPACE } from '@tim-form/form-builder-vue-arco'

const schema: FormSchema = { schemaVersion: 1, form: { layout: 'vertical' }, nodes: [] }
const coreSchema: CoreSchema = schema
const issues: ValidationIssue[] = validateSchema(coreSchema).map(i => ({ fieldId: i.path, code: i.code, message: i.message }))
const adapter: AdapterDefinition | undefined = arcoAdapter
const ns: string = ARCO_NAMESPACE
void [FormDesigner, FormRenderer, defineAdapter, coreValidate, adapter, issues]
`)
  fs.writeFileSync(path.join(tmp, 'tsconfig.json'), JSON.stringify({
    compilerOptions: {
      strict: true, noEmit: true, skipLibCheck: true,
      target: 'ES2020', module: 'ESNext', moduleResolution: 'bundler',
      jsx: 'preserve', jsxImportSource: 'vue', types: [],
    },
    include: ['consumer.ts'],
  }))
  run('node', [tscBin, '-p', 'tsconfig.json'], tmp)
  console.log('  ✓ 类型解析：根入口/核心/Vue/适配器入口与类型声明可解析（tsc strict）')

  // ---- 6. 包内容审查：无源码/测试泄漏、无宿主别名、workspace 协议已替换 ----
  for (const name of PACKAGES) {
    // cwd 定位到 packs 目录并使用文件名，避免 tar 把盘符当作远程主机
    const listing = run('tar', ['-tf', path.basename(tgz[name])], path.dirname(tgz[name]))
    const entries = listing.trim().split('\n')
    const leaked = entries.filter((e) => /(^|\/)(src|tests?)\/|\.test\.|\.spec\./.test(e))
    check(`${name} 包内容无源码/测试泄漏`, leaked.length === 0, leaked.join(', '))
    const manifestRaw = run('tar', ['-xOf', path.basename(tgz[name]), 'package/package.json'], path.dirname(tgz[name]))
    const manifest = JSON.parse(manifestRaw)
    const serialized = JSON.stringify(manifest)
    check(`${name} 发布清单无 workspace 协议`, !serialized.includes('workspace:'))
    check(`${name} 发布清单无宿主绝对路径`, !/["':][A-Za-z]:[\\/]/.test(serialized))
    const deps = { ...manifest.dependencies, ...manifest.peerDependencies }
    check(`${name} 声明依赖均为版本区间`, Object.values(deps).every((v) => typeof v === 'string' && /^[~^><\d]/.test(v)), JSON.stringify(deps))
  }

  // ---- 7. peer 范围：发布清单与工程声明的宿主一致 ----
  const expectPeer = {
    '@tim-form/form-builder-core': {},
    '@tim-form/form-builder-vue': { vue: '>=3.3.0' },
    '@tim-form/form-builder-vue-arco': { vue: '>=3.3.0', '@arco-design/web-vue': '>=2.59.0' },
    '@tim-form/form-builder': { vue: '>=3.3.0', '@arco-design/web-vue': '>=2.59.0' },
  }
  const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)))
  for (const name of PACKAGES) {
    const installed = JSON.parse(fs.readFileSync(path.join(tmp, 'node_modules', name, 'package.json'), 'utf8'))
    check(`${name} peer 范围符合工程声明`, JSON.stringify(sorted(installed.peerDependencies ?? {})) === JSON.stringify(sorted(expectPeer[name])),
      `实际 ${JSON.stringify(installed.peerDependencies ?? {})}，预期 ${JSON.stringify(expectPeer[name])}`)
  }
} catch (err) {
  failures.push(err instanceof Error ? err.message : String(err))
} finally {
  if (failures.length === 0) {
    fs.rmSync(tmp, { recursive: true, force: true })
    console.log('\n包消费验证通过，临时目录已清理。')
  } else {
    console.error(`\n包消费验证失败（${failures.length} 项），临时目录保留：${tmp}`)
    for (const f of failures) console.error(`  ✗ ${f}`)
    process.exit(1)
  }
}
