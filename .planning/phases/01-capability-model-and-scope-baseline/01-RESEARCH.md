# Phase 1: 统一模块契约与作用域基线 - Research

**Researched:** 2026-04-14
**Domain:** canonical module manifest、strict lockfile、scope layering、ownership baseline
**Confidence:** MEDIUM

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

### 模块形态
- **D-01:** 对外主概念定义为“能力包”，用户安装和管理的单位是完整能力，而不是零散工件。
- **D-02:** 内部 canonical model 必须把能力包解析为可分解的工件图，以支持依赖分析、冲突解析、降级报告、适配生成和回滚。
- **D-03:** 规划与实现时应坚持 `module = capability package`、`module -> artifact graph` 这两个视角分离，不把两者混成一个层级。

### 作用域与优先级
- **D-04:** 解析流程必须先按目标工具过滤，只把与当前宿主相关的模块和工件送入后续计算。
- **D-05:** 作用域叠加顺序固定为 `global -> project`，由项目级覆盖全局级。
- **D-06:** 在同一作用域内，用户显式决策优先于模块默认值；系统必须能够输出可解释的 effective config。

### Lockfile 与可重复性
- **D-07:** lockfile 采用严格可重复策略，默认同一份 manifest 与 lockfile 必须解析出一致结果。
- **D-08:** 系统不允许隐式漂移；只有用户显式执行 `update` 时才允许刷新 lockfile。
- **D-09:** 规划时要把 lockfile 视为安装、同步、更新、回滚与诊断的共同基线，而不是可选附属文件。

### 不完整映射行为
- **D-10:** 当模块无法完整映射到某个目标工具时，默认行为为 `degraded with warning`，允许继续，但必须给出清晰告警和降级说明。
- **D-11:** 对会破坏配置一致性、安全边界或写入正确性的高风险映射失败，系统必须升级为 `hard fail`，拒绝继续。
- **D-12:** Phase 1 的契约设计需要提前为 `native`、`translated`、`degraded`、`unsupported` 等支持级别保留表达能力。

### Claude's Discretion
- 统一 manifest 的具体字段拆分、命名与 schema 层次结构
- lockfile 的具体序列化格式与 checksum 组织方式
- effective config 的具体呈现形式
- 降级与高风险失败的判定枚举与错误码设计

### Deferred Ideas (OUT OF SCOPE)
- `Claude Code` 完整适配 — 已明确属于后续阶段，本阶段只保留扩展缝语义
- 自动依赖连线、模块作者 SDK、可移植性报告等增强能力 — 不属于 Phase 1
- 本地 dashboard / Web UI — 明确超出 `v1` 范围
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| MODL-01 | 用户可以用统一 manifest 定义模块的类型、来源、版本、依赖、作用域和目标工具兼容范围 | `Architecture Patterns` 中的 capability package -> artifact graph、manifest schema 分层、support-status 预留 |
| MODL-03 | 用户可以生成并持久化 lockfile，以固定一次安装或同步所使用的模块版本和解析结果 | `Architecture Patterns` 中的 strict lockfile snapshot、`Don't Hand-Roll` 的 schema/semver 建议、`Common Pitfalls` 的漂移与浅 lockfile 风险 |
| SCOPE-01 | 用户可以按 `global` 与 `project` 作用域安装或启用模块 | `Architecture Patterns` 中的 target-first scope resolution、ownership/state boundary、effective config/provenance 输出 |
| SCOPE-02 | 用户可以针对特定目标工具启用或禁用某个模块 | `Architecture Patterns` 中的 tool pre-filter、target toggle 模型、support-status 与 enablement 分离 |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- 所有文档必须使用中文。
- 规划类任务先给实现计划，再进入实现。
- 文件和目录必须使用 Kebab Case；`index.ts/js/tsx` 仅允许作为导出入口。
- 禁止硬编码密钥、令牌、密码、IP、证书等敏感值；配置必须来自环境变量或配置文件。
- 可能失败的操作必须有错误处理和可诊断信息。
- 公共 API 必须有详细 JSDoc/TSDoc。
- 修改代码或文档前优先走 GSD 工作流，并保持 `.planning/` 同步。
- 功能分支合并主分支时建议使用 `--no-ff` 保留历史。

## Summary

Phase 1 不是“先定义一个 manifest 文件”这么简单，而是在为后续 Phase 2 到 Phase 5 建立统一解析内核。当前最稳妥的做法是把用户可见对象建模为 `capability package`，把内部求值对象建模为 `artifact graph`，两者分层而不是混写到同一数据结构里。这样后面无论是导入、冲突解析、适配生成，还是降级报告、回滚与 doctor，都能围绕同一份 canonical model 运作。

从当前官方文档看，Phase 1 应把“确定性”和“可解释性”同时做进模型层。`pnpm` 已经支持把 runtime 精确版本和 checksum 落进 lockfile；Codex 与 Cursor 也都存在明确的全局/项目层配置与指令加载边界。因此 lockfile 不应该只记录“模块版本”，而应记录一次解析后的完整快照：解析器版本、源引用、校验摘要、目标过滤结果、作用域展开结果、effective config、support status 和 ownership claim。

Phase 1 还必须提前定义三条边界，不然后续阶段会返工。第一，目标工具过滤先于 scope merge。第二，enablement 与 support status 分离，`disabled` 不等于 `unsupported`。第三，manifest、lockfile、runtime state 必须分离：manifest 是用户意图，lockfile 是机器求值结果，runtime state 才是后续安装历史与快照。把这三层混在一起，会直接破坏 MODL-03 和 SCOPE-01/02 的可验证性。

**Primary recommendation:** 用 `JSON Schema 2020-12 + Ajv2020` 定义 capability manifest / lockfile / support-status / effective-config 的 canonical contract，并以“先按 target 过滤，再按 `global -> project` 合并，最后应用显式 override”的解析顺序作为 Phase 1 的核心不变量。

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node.js | 24.x LTS（官方发布页显示 `v24` 为 Active LTS，Last updated 2026-03-24） | 运行时、`crypto` checksum、文件系统与 CLI 执行 | 官方当前建议生产使用 Active LTS；项目也已锁定 Node 24 路线。 |
| pnpm | 10.33.0（npm modified 2026-04-10） | 依赖管理、lockfile、runtime pinning | 官方 `package.json` 文档已支持 `devEngines.runtime` 与 lockfile 记录精确 runtime 版本和 checksum，正好匹配 strict reproducibility。 |
| TypeScript | 6.0.2（npm modified 2026-04-01） | 领域模型、schema 辅助类型、解析器实现 | 需要对 manifest、lockfile、scope merge 和 provenance 保持强类型约束。 |
| JSON Schema Draft 2020-12 | 2020-12（spec published 2022-06-16） | canonical contract 标准 | 官方 draft 2020-12 明确提供 `prefixItems`、`$dynamicRef`、`unevaluated*` 等更适合复杂配置协议的能力。 |
| Ajv | 8.18.0（npm modified 2026-02-20） | 运行时 schema 校验 | 官方文档明确支持 draft 2020-12，但要求使用单独的 Ajv2020 实例；还能提供 TypeScript `JSONSchemaType` 和 type guard。 |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| semver | 7.7.4（npm modified 2026-03-19） | 版本约束、依赖范围、更新策略 | manifest/lockfile 中凡是有版本范围、固定版本、更新判断，都用它，不自己 parse。 |
| Vitest | 4.1.4（npm modified 2026-04-09） | 单元与集成测试 | Phase 1 主要是纯领域逻辑与 schema 校验，Vitest 足够且启动快。 |
| `node:sqlite` | Node 内建（官方文档 Added in v22.5.0；目前 Stability 1.2 RC） | 后续 runtime state store 方向 | Phase 1 只需预留 state model，不必立刻落 SQLite；如后续执行环境不稳，再切 `better-sqlite3`。 |
| `@oclif/core` | 4.10.5（npm modified 2026-04-04） | CLI 命令层 | Phase 1 不是 CLI-heavy，但后续 phase 全靠它承接 validate / resolve / doctor / update 命令。 |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| JSON Schema 2020-12 + Ajv2020 | Zod-first | Zod 适合应用层入参校验，但这里需要标准化 metaschema、独立 schema 文件、未来导入器和第三方生态互操作。 |
| strict JSON lockfile | YAML/TOML lockfile | YAML/TOML 更适合人工编辑，不适合作为机器主写、稳定排序和 checksum 基线。 |
| `pnpm` + `packageManager` + `devEngines.runtime` | 只在 README 里写 Node/pnpm 版本要求 | 文档约定不会自动防漂移，也不能把 runtime 精确版本写入 lockfile。 |
| later `node:sqlite` / `better-sqlite3` state store | 现在就上远程 DB | Phase 1 只建 state boundary，不做远程控制面；过早引入远程状态会扩大范围。 |

**Installation:**
```bash
corepack use pnpm@10.33.0
pnpm add ajv@8.18.0 semver@7.7.4 @oclif/core@4.10.5
pnpm add -D typescript@6.0.2 vitest@4.1.4 @types/node
```

**Version verification:** 已通过 `npm view` 校验推荐包的当前版本与最近修改时间；本机 `pnpm` 现为 `10.29.2`，低于建议版本 `10.33.0`，规划时应把 runtime/package-manager pinning 作为 Wave 0。

## Architecture Patterns

### Recommended Project Structure

```text
packages/
├── canonical-contract/        # manifest/lockfile/support-status/effective-config schemas and TS types
│   ├── schemas/
│   └── src/
├── resolution-core/           # target filter, scope merge, provenance, ownership calculation
│   └── src/
├── cli/                       # oclif commands; Phase 1 only needs validate/inspect stubs
│   └── src/
└── shared-testing/            # fixtures, golden manifests, golden lockfiles
    └── src/
tests/
├── fixtures/
│   ├── manifests/
│   └── lockfiles/
└── unit/
```

### Pattern 1: Capability Package 与 Artifact Graph 分层

**What:** manifest 只表达“用户安装的能力包”及其声明；解析后再产出内部 artifact graph，用于后续 target adapter、冲突解析和 ownership 计算。

**When to use:** 从 Phase 1 开始统一采用，不能等到导入器或适配器阶段再补。

**Recommended shape:**
- manifest 关心：`module identity`、`source`、`version`、`dependencies`、`default enablement`、`scope defaults`、`target filters`。
- artifact graph 关心：`artifact id`、`artifact kind`、`source path`、`target compatibility`、`ownership mode`、`support status`、`provenance`。
- support status 放在 `(artifact,target)` 维度，再聚合出模块级 status；不要只存模块级一个字段。

**Example:**
```typescript
export type TargetId = 'codex-cli' | 'cursor' | 'claude-code'

export type SupportStatus =
  | 'native'
  | 'translated'
  | 'degraded'
  | 'unsupported'

export interface CapabilityManifest {
  manifestVersion: 1
  module: {
    id: string
    version: string
    source: SourceRef
  }
  defaults: {
    enabled: boolean
    scope: 'global' | 'project'
    targets: Partial<Record<TargetId, boolean>>
  }
  dependencies: DependencyRef[]
}

export interface ResolvedArtifactNode {
  artifactId: string
  artifactKind: string
  target: TargetId
  supportStatus: SupportStatus
  ownership: 'authoritative-state' | 'generated-artifact' | 'user-owned-overlay'
  sourcePath: string
}
```

### Pattern 2: Strict Lockfile Snapshot

**What:** lockfile 是机器生成、默认不可手改的解析快照；必须足够完整，使“同一 manifest + 同一 lockfile + 同一 resolver version”得到同一结果。

**When to use:** 每次 `resolve` 成功后生成；后续 `install/sync/update/doctor` 都读取它，而不是重新猜测解析结果。

**Lockfile minimum payload:**
- `lockfileVersion`
- `resolverVersion`
- `manifestDigest`
- `sourceDigests[]`
- `resolvedModules[]`
- `resolvedArtifacts[]`
- `effectiveConfigByTargetAndScope`
- `supportOutcomes`
- `warnings[]`
- `ownershipClaims[]`

**Example:**
```json
{
  "lockfileVersion": 1,
  "resolverVersion": "0.1.0",
  "manifestDigest": "sha256:...",
  "resolvedModules": [
    {
      "moduleId": "acme/gsd-core",
      "version": "1.2.3",
      "source": {
        "kind": "github",
        "ref": "9f2f0c1"
      }
    }
  ],
  "resolvedArtifacts": [
    {
      "artifactId": "acme/gsd-core/cursor-rule/react-patterns",
      "target": "cursor",
      "supportStatus": "native",
      "ownership": "generated-artifact"
    }
  ]
}
```

### Pattern 3: Target-First Scope Resolution

**What:** 先对模块和工件做目标工具过滤，再按 `global -> project` 做 merge，最后在同一 scope 内应用“显式用户 override 优先于模块默认值”。

**When to use:** 所有 effective config 与 future conflict detection 都必须复用这条顺序。

**Reasoning from official docs:**
- Codex 官方文档区分 `~/.codex/config.toml` 与 `.codex/config.toml`，且 project-scoped config 只在 trusted project 生效。
- Cursor 官方文档区分 `~/.cursor/mcp.json` 与 `.cursor/mcp.json`，Rules 也区分 Team / Project / User，并明确存在 precedence。
- 所以内部模型若先 merge scope 再做 target 过滤，会把本不属于该 target 的配置带进 effective config。

**Example:**
```typescript
export function resolveEnablement(input: ResolutionInput): EffectiveModuleConfig {
  const targetScoped = filterByTarget(input, input.target)
  const globalLayer = buildScopeLayer(targetScoped, 'global')
  const projectLayer = buildScopeLayer(targetScoped, 'project')

  return mergeScopes(globalLayer, projectLayer, {
    sameScopePrecedence: 'explicit-user-override-over-default',
  })
}
```

### Pattern 4: Ownership 与 State Boundary 先定义

**What:** Phase 1 就要定义三类状态对象，而不是把它们都塞进 lockfile。

**Boundary:**
- manifest: 用户声明的期望状态
- lockfile: 机器解析后的确定性快照
- runtime state: 后续安装历史、快照、rollback pointer、drift baseline

**Ownership classes:**
- `authoritative-state`: 系统自己的 schema/lock/state 文件
- `generated-artifact`: 由 adapter 渲染的目标工件
- `user-owned-overlay`: 用户手写且系统只能引用/合并、不能整文件覆盖的层

**Example:**
```typescript
export interface OwnershipClaim {
  path: string
  owner: 'omni-context'
  mode: 'authoritative-state' | 'generated-artifact' | 'user-owned-overlay'
  deleteOnUninstall: boolean
}
```

### Pattern 5: Support Status 与 Failure Policy 分离

**What:** `supportStatus` 表达“能力如何映射”，`failurePolicy` 表达“能不能继续执行”。两者不能合并成一个布尔值。

**When to use:** Phase 1 只需要定义字段与枚举，不需要实现 adapter 判断逻辑。

**Recommended enum:**
- `supportStatus`: `native | translated | degraded | unsupported`
- `failurePolicy`: `warn | block`

**Inference:** 这是基于 Codex/Cursor 官方文档暴露出的不同能力面做的内部设计推论，不是某个宿主工具现成字段。

### Anti-Patterns to Avoid

- **把 manifest 写成目标工具原生配置的合集：** 这样会让 Cursor/Codex 的格式反向定义 canonical model。
- **用 display name 做主键：** 后续导入、别名迁移和冲突解析都会出问题，必须有稳定 `module.id` / `artifactId`。
- **lockfile 只存版本不存解析结果：** 这不能满足 MODL-03 的“固定解析结果”要求。
- **先做 scope merge 再做 target filter：** 会把错误 target 的模块误带入 effective config。
- **把 `disabled` 和 `unsupported` 混成一回事：** 一个是用户决策，一个是能力判断，语义不同。

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| manifest / lockfile 校验 | 自定义递归字段校验器 | JSON Schema 2020-12 + Ajv2020 | 有 metaschema、错误路径、draft 2020-12 特性、跨文件可复用。 |
| 版本范围与升级判断 | 手写正则切版本号 | `semver` | 预发布、范围比较、兼容判断边界太多。 |
| Node/pnpm 版本一致性 | README 文字约定 | `packageManager` + `devEngines.runtime` | `pnpm` 官方支持把精确 runtime 版本和 checksum 落入 lockfile。 |
| target artifact 语义 | 自造“万能 DSL”把 rules/hooks/mcp 全部揉平 | capability package + typed artifact graph | 统一层需要 typed metadata，不是先做文本拼接器。 |
| secrets 处理 | 在 manifest/lockfile 里写真实 token | 环境变量引用和 opaque placeholders | Cursor MCP 与项目约束都要求避免硬编码敏感信息。 |

**Key insight:** 这个阶段要构建的是“配置编译器的领域模型”，不是“多工具文本模板器”。凡是已经有标准格式、成熟 validator 或成熟 versioning 语义的地方，都不要自造协议。

## Common Pitfalls

### Pitfall 1: 把 capability package 和 artifact graph 混成一个层

**What goes wrong:** manifest 一开始就包含大量 target-specific artifact 细节，后面导入和适配只能继续堆 if/else。

**Why it happens:** 想快速支持 Cursor/Codex，直接拿原生文件结构做内部模型。

**How to avoid:** manifest 只声明能力包和默认策略；artifact graph 由 resolver 生成。

**Warning signs:** 同一个 manifest 里直接出现 `.cursor/rules/*.mdc`、`.codex/config.toml` 级别路径与字段。

### Pitfall 2: lockfile 太浅，无法证明“同一输入同一输出”

**What goes wrong:** lockfile 只记录版本号，不记录 source digest、support outcome、effective config、resolver version。

**Why it happens:** 把 lockfile 当成“包管理器版本快照”，而不是“解析引擎快照”。

**How to avoid:** lockfile 至少要覆盖 manifest 摘要、resolved graph、target outcome、ownership claim 和 warnings。

**Warning signs:** manifest 改了 target toggle 或 scope 默认值，但 lockfile 仍然“看起来没变”。

### Pitfall 3: scope 计算顺序错误

**What goes wrong:** 先做全量 merge，再去掉不属于当前 target 的配置，最终 effective config 不可解释。

**Why it happens:** 误把 target 当作最终渲染时才需要的信息。

**How to avoid:** 把 `filterByTarget()` 固定在解析管线最前面，并写成独立可测试步骤。

**Warning signs:** 同一个模块在 `cursor` 被禁用，但仍然影响 `codex-cli` 的 conflict 或 effective config。

### Pitfall 4: support status 与 enablement 混淆

**What goes wrong:** 用户关闭模块时被显示为 `unsupported`，或者模块 `unsupported` 时仍被当作“只是 disabled”。

**Why it happens:** 只保留一个 `enabled: boolean` 或一个 `status` 字段。

**How to avoid:** 分离 `enabled`、`supportStatus`、`failurePolicy` 三个概念。

**Warning signs:** CLI 无法回答“这是用户禁用，还是宿主不支持？”。

### Pitfall 5: 没有 ownership baseline

**What goes wrong:** Phase 2/3 写适配器时才发现不知道哪些路径可删、可覆盖、可 merge。

**Why it happens:** 认为 ownership 是安装阶段问题。

**How to avoid:** Phase 1 就在 contract 里声明 ownership class 与 delete/merge policy 占位。

**Warning signs:** uninstall 设计时只能靠“猜哪些文件是系统写的”。

## Code Examples

Verified patterns from official sources:

### Pin project runtime with pnpm
```json
// Source: https://pnpm.io/package_json
{
  "packageManager": "pnpm@10.33.0",
  "devEngines": {
    "runtime": {
      "name": "node",
      "version": "^24.4.0",
      "onFail": "download"
    }
  }
}
```

### Validate draft-2020-12 with Ajv2020
```typescript
// Source: https://ajv.js.org/json-schema
import Ajv2020 from 'ajv/dist/2020'

const ajv = new Ajv2020()
```

### Typed schema validation with Ajv
```typescript
// Source: https://ajv.js.org/guide/typescript.html
import Ajv, { JSONSchemaType } from 'ajv'

interface ModuleRecord {
  id: string
  enabled?: boolean
}

const schema: JSONSchemaType<ModuleRecord> = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    enabled: { type: 'boolean', nullable: true }
  },
  required: ['id'],
  additionalProperties: false
}

const ajv = new Ajv()
const validate = ajv.compile(schema)
```

### Cursor MCP config uses project/global files and env interpolation
```json
// Source: https://cursor.com/docs/mcp
{
  "mcpServers": {
    "local-server": {
      "command": "python",
      "args": ["${workspaceFolder}/tools/mcp_server.py"],
      "env": {
        "API_KEY": "${env:API_KEY}"
      }
    }
  }
}
```

### Codex project-scoped config file
```toml
# Source: https://developers.openai.com/codex/config-reference
#:schema https://developers.openai.com/codex/config-schema.json
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| 用宿主原生配置直接当内部模型 | canonical contract -> resolved artifact graph -> target render | 当前多宿主工具生态的通用做法；本项目研究结论 2026-04-14 | 能支撑多宿主、冲突解析和 support-status。 |
| JSON Schema 旧式 tuple `items + additionalItems` | Draft 2020-12 `prefixItems + items` | JSON Schema 2020-12，2022-06-16 | 适合表达结构化数组/tuple，避免旧语义混淆。 |
| 同一 Ajv 实例混用不同 draft | 为 draft 2020-12 使用单独 Ajv2020 实例 | Ajv 8 当前官方文档 | 避免 schema 版本混用导致的隐藏错误。 |
| 只在文档中约定 Node 版本 | `devEngines.runtime` + lockfile 精确记录 runtime 版本和 checksum | pnpm `devEngines.runtime` added in v10.14 / `engines.runtime` added in v10.21.0 | 提高解析和安装环境的一致性。 |
| “部分支持”只打印文字说明 | 明确 `native / translated / degraded / unsupported` + `warn / block` | 当前多宿主能力建模的推荐方向；本项目 Phase 1 决策已锁定 | 后续 adapter 与 doctor 才能做可解释输出。 |

**Deprecated/outdated:**
- 把 `additionalItems` 当作 draft 2020-12 的可用关键字：Ajv 官方文档明确说明 draft 2020-12 中不支持，应改用 `prefixItems` 和新的 `items`。
- 在同一个 Ajv instance 中混用 draft 2020-12 与更早 draft：Ajv 官方文档明确说明不兼容。

## Open Questions

1. **manifest 作者体验采用单文件还是多包目录发现**
   - What we know: Phase 1 只需要定义 canonical contract，不需要实现导入器。
   - What's unclear: 用户最终更偏好 repo 根单清单，还是每个 capability package 自带 manifest。
   - Recommendation: schema 先保持 source-agnostic，Phase 2 再在导入器层决定单文件与目录发现策略。

2. **lockfile 是否需要同时存聚合摘要与逐节点摘要**
   - What we know: 要满足 MODL-03，至少需要根 manifest digest 和 resolved graph snapshot。
   - What's unclear: doctor/repair 阶段是否只用根摘要就够，还是必须逐节点 checksum。
   - Recommendation: Phase 1 直接设计双层摘要，避免 Phase 4 再做破坏性升级。

3. **support-status 的聚合口径**
   - What we know: `(artifact,target)` 维度必须存在，模块级 status 需要聚合。
   - What's unclear: “模块级 degraded” 是任一 artifact degraded 即算，还是按关键工件集合判断。
   - Recommendation: Phase 1 先定义聚合接口和可扩展策略位，具体算法放到 Phase 3 adapter 实现时确定。

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | TypeScript/Ajv/Vitest runtime | ✓ | 24.13.0 | — |
| npm | package metadata lookup / bootstrap | ✓ | 11.6.2 | — |
| pnpm | package manager and lock discipline | ✓ | 10.29.2 | `corepack use pnpm@10.33.0` |
| corepack | pin pnpm version | ✓ | 0.34.5 | install pnpm globally |
| git | future source refs and reproducible source pinning | ✓ | 2.50.1 | — |
| sqlite3 CLI | optional local inspection only | ✓ | 3.51.0 | later use `node:sqlite` or `better-sqlite3` |

**Missing dependencies with no fallback:**
- None.

**Missing dependencies with fallback:**
- None, but `pnpm` should be upgraded from `10.29.2` to `10.33.0` before implementation to match the verified stack.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.4 |
| Config file | none — see Wave 0 |
| Quick run command | `pnpm vitest run tests/unit/**/*.test.ts` |
| Full suite command | `pnpm vitest run && pnpm tsc --noEmit` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| MODL-01 | manifest schema 能表达模块类型、来源、版本、依赖、作用域与 target compatibility，并拒绝非法组合 | unit | `pnpm vitest run tests/unit/manifest-schema.test.ts -t "validates capability manifest"` | ❌ Wave 0 |
| MODL-03 | lockfile 固定解析结果，manifest digest 或 resolver version 改变时能识别 stale state | unit | `pnpm vitest run tests/unit/lockfile-schema.test.ts -t "captures resolved snapshot"` | ❌ Wave 0 |
| SCOPE-01 | `project` 覆盖 `global`，并输出可解释 effective config | unit | `pnpm vitest run tests/unit/scope-resolution.test.ts -t "project overrides global"` | ❌ Wave 0 |
| SCOPE-02 | target-specific enable/disable 在 `codex-cli` / `cursor` 上独立生效 | unit | `pnpm vitest run tests/unit/target-filter.test.ts -t "target toggle is isolated"` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `pnpm vitest run tests/unit/**/*.test.ts`
- **Per wave merge:** `pnpm vitest run && pnpm tsc --noEmit`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `package.json` — 固定 `packageManager` 与 `devEngines.runtime`
- [ ] `tsconfig.json` — 开启 `strict` / `strictNullChecks`
- [ ] `vitest.config.ts` — 测试入口与路径别名
- [ ] `tests/unit/manifest-schema.test.ts` — 覆盖 MODL-01
- [ ] `tests/unit/lockfile-schema.test.ts` — 覆盖 MODL-03
- [ ] `tests/unit/scope-resolution.test.ts` — 覆盖 SCOPE-01
- [ ] `tests/unit/target-filter.test.ts` — 覆盖 SCOPE-02

## Sources

### Primary (HIGH confidence)

- JSON Schema Draft 2020-12 — https://json-schema.org/draft/2020-12
  - 核验 canonical schema 版本、`prefixItems`、`$dynamicRef`、`unevaluated*` 等特性。
- JSON Schema 2020-12 Release Notes — https://json-schema.org/draft/2020-12/release-notes
  - 核验 `items/additionalItems -> prefixItems/items` 的变化与设计意图。
- Ajv JSON Schema docs — https://ajv.js.org/json-schema
  - 核验 draft 2020-12 需要单独 Ajv2020 实例，且不能与旧 draft 混用。
- Ajv TypeScript guide — https://ajv.js.org/guide/typescript.html
  - 核验 `JSONSchemaType`、type guard、`strictNullChecks` 要求。
- pnpm `package.json` docs — https://pnpm.io/package_json
  - 核验 `devEngines.runtime` / `engines.runtime` 语义与 lockfile runtime pinning。
- pnpm workspaces docs — https://pnpm.io/workspaces
  - 核验 `workspace:` protocol、shared lockfile、workspace precedence。
- Node.js releases — https://nodejs.org/en/about/previous-releases
  - 核验 Node 24 仍为 Active LTS。
- Node.js `node:sqlite` docs — https://nodejs.org/api/sqlite.html
  - 核验后续 runtime state store 的内建方向与当前稳定度。
- oclif plugins docs — https://oclif.io/docs/plugins/
  - 核验 CLI 后续插件/命令扩展方式。
- Codex Configuration Reference — https://developers.openai.com/codex/config-reference
  - 核验 `~/.codex/config.toml`、`.codex/config.toml`、trusted project、project doc settings。
- Codex AGENTS.md guide — https://developers.openai.com/codex/guides/agents-md
  - 核验 AGENTS 发现顺序、字节上限、fallback filenames。
- Cursor Rules — https://cursor.com/docs/rules
  - 核验 Project/User/Team Rules、`.cursor/rules`、`AGENTS.md`、preference order。
- Cursor MCP — https://cursor.com/docs/mcp
  - 核验 `.cursor/mcp.json`、`~/.cursor/mcp.json`、env interpolation、project/global split。
- Cursor Plugins Reference — https://cursor.com/docs/reference/plugins
  - 核验 Cursor plugin manifest、skills/rules/agents/mcp 作为 artifact 类型的现实形态。
- npm registry metadata（2026-04-14 实查）
  - 核验 `typescript`、`pnpm`、`ajv`、`@oclif/core`、`vitest`、`semver` 当前版本与最近修改时间。

### Secondary (MEDIUM confidence)

- `.planning/research/SUMMARY.md`
  - 用于承接项目级架构结论，避免 Phase 1 重复探索已锁定方向。
- `.planning/research/ARCHITECTURE.md`
  - 用于确认 canonical model、resolution engine、ownership 等既有研究结论。
- `.planning/research/STACK.md`
  - 用于与最新官方文档做交叉验证。

### Tertiary (LOW confidence)

- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - 关键结论均来自官方文档与 npm registry 实查。
- Architecture: MEDIUM - 核心模式可靠，但 manifest/lockfile 的具体字段组织仍需在 Phase 1 计划中定稿。
- Pitfalls: HIGH - 与项目锁定决策和官方配置层级文档高度一致。

**Research date:** 2026-04-14
**Valid until:** 2026-05-14
