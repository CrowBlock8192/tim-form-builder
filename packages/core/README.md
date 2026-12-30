# @tim-form/form-builder-core

表单协议核心：Schema 类型、结构校验、旧格式迁移、规则语义与注册元数据（框架无关，纯 TypeScript，无 UI 依赖）。

## 安装

```bash
pnpm add @tim-form/form-builder-core
```

无 peer 依赖；Node.js >= 20。

## 公开入口

| 导出 | 说明 |
| --- | --- |
| `validateSchema` | 结构校验，问题按 JSON Pointer 路径定位（`declaredNamespaces` 放行适配器扩展命名空间） |
| `migrateSchema` | 旧格式（`widgetsConfig`）→ `schemaVersion 1`，幂等，可传 `registry` / `declaredNamespaces` |
| `SchemaIssueCode` / `ValidationCode` | 结构校验与运行时校验问题码 |
| `builtinTypes` / `createRegistry` / `isBuiltinType` | 内置字段类型元数据与注册表构建 |
| `createNode` / `generateNodeId` / `cloneNodeWithNewIds` | 节点工厂与整树复制（副本 id 去重） |
| `walkNodes` / `collectFields` | 节点遍历与字段收集 |
| `SCHEMA_VERSION` | 当前协议版本 |

协议类型（`FormSchema` / `FormNode` / `SchemaIssue` 等）随入口一同导出，完整清单见 `dist/index.d.ts`。

## License

MIT
