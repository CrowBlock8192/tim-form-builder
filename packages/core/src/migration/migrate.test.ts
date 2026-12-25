import { describe, expect, it } from 'vitest'
import { migrateSchema } from './migrate.js'
import legacyFlat from '../../../../docs/analyze/fixtures/legacy-flat-14-fields.json'
import goldenFlat from '../../../../docs/analyze/fixtures/migrated/legacy-flat-14-fields.migrated.json'
import legacyGrid from '../../../../docs/analyze/fixtures/legacy-grid-2col.json'
import goldenGrid from '../../../../docs/analyze/fixtures/migrated/legacy-grid-2col.migrated.json'
import legacyTab from '../../../../docs/analyze/fixtures/legacy-tab-2pane.json'
import goldenTab from '../../../../docs/analyze/fixtures/migrated/legacy-tab-2pane.migrated.json'

/** 黄金样例：docs/analyze/fixtures/migrated/README.md 定义的比较契约。 */
const CASES = [
  { name: 'legacy-flat-14-fields', legacy: legacyFlat, golden: goldenFlat, warnings: ['legacy.uploadHostConfigKept'] },
  { name: 'legacy-grid-2col', legacy: legacyGrid, golden: goldenGrid, warnings: [] },
  { name: 'legacy-tab-2pane', legacy: legacyTab, golden: goldenTab, warnings: [] },
] as const

describe('migrateSchema 黄金样例', () => {
  for (const { name, legacy, golden, warnings } of CASES) {
    it(`${name}：schema 精确匹配、warnings 序列一致、迁移幂等`, () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- 顶层 _expected 为断言数据，比较前剥离
      const { _expected, ...expected } = golden

      const result = migrateSchema(legacy)
      expect(result.ok).toBe(_expected.ok)
      if (!result.ok) throw new Error(`迁移失败：${JSON.stringify(result.errors)}`)
      expect(JSON.parse(JSON.stringify(result.schema))).toEqual(expected)
      expect(result.warnings.map((w) => ({ code: w.code, path: w.path }))).toEqual(_expected.warnings)
      expect(result.warnings.map((w) => w.code)).toEqual(warnings)

      // 幂等：对输出再次迁移，schema 不变且无告警
      const again = migrateSchema(result.schema)
      if (!again.ok) throw new Error(`幂等迁移失败：${JSON.stringify(again.errors)}`)
      expect(again.schema).toEqual(result.schema)
      expect(again.warnings).toEqual([])
    })
  }
})
