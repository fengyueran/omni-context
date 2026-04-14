# Phase 1: 统一模块契约与作用域基线 - Research

**Researched:** 2026-04-14
**Domain:** 跨 AI 编码工具统一管理层的 canonical schema、scope layering 与 reproducible lock/state 设计
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- 对外主概念定义为“能力包”，用户安装和管理的单位是完整能力，而不是零散工件。
- 内部 canonical model 必须把能力包解析为可分解的工件图，以支持依赖分析、冲突解析、降级报告、适配生成和回滚。
- 规划与实现时应坚持 `module = capability package`、`module -> artifact graph` 这两个视角分离，不把两者混成一个层级。
- 解析流程必须先按目标工具过滤，只把与当前宿主相关的模块和工件送入后续计算。
- 作用域叠加顺序固定为 `global -> project`，由项目级覆盖全局级。
- 在同一作用域内，用户显式决策优先于模块默认值；系统必须能够输出可解释的 effective config。
- lockfile 采用严格可重复策略，默认同一份 manifest 与 lockfile 必须解析出一致结果。
- 系统不允许隐式漂移；只有用户显式执行 `update` 时才允许刷新 lockfile。
- 规划时要把 lockfile 视为安装、同步、更新、回滚与诊断的共同基线，而不是可选附属文件。
- 当模块无法完整映射到某个目标工具时，默认行为为 `degraded with warning`，允许继续，但必须给出清晰告警和降级说明。
- 对会破坏配置一致性、安全边界或写入正确性的高风险映射失败，系统必须升级为 `hard fail`，拒绝继续。
- Phase 1 的契约设计需要提前为 `native`、`translated`、`degraded`、`unsupported` 等支持级别保留表达能力。

### the agent's Discretion
- 统一 manifest 的具体字段拆分、命名与 schema 层次结构
- lockfile 的具体序列化格式与 checksum 组织方式
- effective config 的具体呈现形式
- 降级与高风险失败的判定枚举与错误码设计

### Deferred Ideas (OUT OF SCOPE)
- `Claude Code` 完整适配
- 自动依赖连线、模块作者 SDK、可移植性报告
- 本地 dashboard / Web UI

</user_constraints>

<research_summary>
## Summary

Phase 1 不该被当成“先随便写个 manifest 文件”的轻量步骤，而应当被视为整个 Omni Context 的系统建模阶段。后续的导入、冲突解析、适配器渲染和 install/sync 生命周期，全都依赖这里对 canonical model、ownership、scope layering、lockfile 和 diagnostics surface 的定义是否足够稳定。

对这个阶段最重要的研究结论有三条。第一，模块的用户概念和系统内部概念必须分离：对外是能力包，对内是工件图。第二，优先级和冲突不应留给未来适配器解决，而必须在 Phase 1 就为中央 resolution engine 预留严格的表达模型。第三，lockfile 不只是“锁版本”，它还需要成为已解析结果、source provenance、scope 决议和 future rollback/drift detection 的共同基线。

**Primary recommendation:** 先交付一套最小但完整的 canonical contract family，包括 `manifest schema`、`artifact schema`、`capability/status model`、`ownership model`、`resolution result model`、`lockfile schema` 与 `effective config view`，再进入 Phase 2。
</research_summary>

<standard_stack>
## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| TypeScript | 6.x | 建立 canonical domain types、schema helpers、解析结果模型 | 这个阶段本质是“建模 + 契约”，强类型对长期演化最重要 |
| JSON Schema Draft 2020-12 | 2020-12 | 定义 manifest、artifact、lockfile、diagnostics 的可机读契约 | 跨工具和未来模块生态都需要语言无关、可校验的契约 |
| Ajv | 8.x | 运行时校验 schema | 适合安装前校验、导入校验、配置升级校验 |
| `jsonc-parser` | 3.x | 支撑内部 source-of-truth 的 JSONC 编辑与最小 diff 更新 | 适合系统内部配置与未来 effective config 生成 |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `semver` | 7.x | 版本范围与兼容性判断 | schema version、模块版本、宿主兼容范围解析 |
| `@iarna/toml` | 2.x | TOML 解析与输出 | 只是为了 Phase 3 以后输出 `Codex` 工件，不应成为 Phase 1 的内部真相 |
| SQLite / `node:sqlite` | Node 24+ | 未来状态层候选 | 本阶段只需先定义状态模型和持久化边界，不必立即落实现存储 |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| JSON Schema + Ajv | Zod-first | Zod 适合局部 API 入参，不适合作为跨工具 canonical contract 根 |
| JSONC internal source | YAML | YAML 不利于机器改写、最小 diff 和冲突处理 |
| capability package -> artifact graph | single-level module model | 实现更简单，但会让未来降级、冲突和适配器建模失真 |

**Installation:**
```bash
pnpm add ajv jsonc-parser semver
pnpm add -D typescript
```
</standard_stack>

<architecture_patterns>
## Architecture Patterns

### Recommended Project Structure
```text
src/
├── domain/
│   ├── manifests/          # capability package schema + types
│   ├── artifacts/          # internal artifact graph types
│   ├── resolution/         # scope, precedence, support-status models
│   ├── lockfile/           # resolved snapshot + provenance types
│   └── diagnostics/        # warnings, hard-fail conditions, explanations
├── schema/
│   ├── manifest.schema.json
│   ├── artifact.schema.json
│   ├── lockfile.schema.json
│   └── effective-config.schema.json
└── shared/
    ├── ids/
    ├── versioning/
    └── errors/
```

### Pattern 1: Capability Package Outside, Artifact Graph Inside
**What:** 用户安装的是能力包，但系统内部必须把它拆成多种 artifact 节点与依赖边。  
**When to use:** 任何一个模块需要同时包含 `rules`、`skills`、`agents`、`MCP`、模板或命令包装时。  
**Example:**
```typescript
export interface CapabilityPackage {
  id: string;
  version: string;
  artifacts: ArtifactNode[];
  dependencies?: PackageDependency[];
}

export interface ArtifactNode {
  id: string;
  kind: "instruction" | "rule" | "skill" | "agent" | "mcp-server" | "template" | "command";
  targets?: Array<"codex" | "cursor" | "claude">;
  payload: Record<string, unknown>;
}
```

### Pattern 2: Scope Resolution As Data, Not As If-Else Sprawl
**What:** 把目标过滤、作用域叠加、显式 override、默认值回退都表达成可追踪的 resolution output。  
**When to use:** 只要未来需要 effective config、冲突解释、dry-run diff 或 rollback。  
**Example:**
```typescript
export interface ResolutionDecision {
  artifactId: string;
  target: "codex" | "cursor" | "claude";
  scopeChain: Array<"global" | "project">;
  selectedSource: string;
  overriddenBy?: string;
  status: "native" | "translated" | "degraded" | "unsupported";
  risk: "none" | "warning" | "hard-fail";
}
```

### Pattern 3: Lockfile As Resolved Snapshot
**What:** lockfile 记录的不是“用户写了什么”，而是“系统最终解析出了什么”。  
**When to use:** 任何需要严格可重复、可回滚、可 drift detection 的工具。  
**Example:**
```typescript
export interface ResolvedLockfile {
  schemaVersion: string;
  generatedAt: string;
  packages: Array<{
    id: string;
    version: string;
    source: string;
    checksum?: string;
  }>;
  decisions: ResolutionDecision[];
}
```

### Anti-Patterns to Avoid
- **把宿主配置格式当内部模型：** 不要把 `.codex/config.toml` 或 `.cursor/mcp.json` 直接当内部 schema。
- **把冲突解析留到适配器层：** 这样每个宿主都会有一套不同的优先级语义，后面无法解释结果。
- **把 lockfile 只做成版本列表：** 这样无法支撑 future rollback、drift detection 和 effective config 解释。
</architecture_patterns>

<dont_hand_roll>
## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| schema validation | 手写字段校验器 | JSON Schema + Ajv | 后续 schema 演进、兼容检查和 tooling 都更稳定 |
| semantic version parsing | 字符串 split 比较版本 | `semver` | 版本范围、pre-release、兼容边界很容易手写出错 |
| JSONC merge/edit | 正则或字符串拼接配置 | `jsonc-parser` | 需要保留注释、位置和最小 diff |
| TOML round-trip | 直接字符串模板生成 TOML | `@iarna/toml` | 后续输出 Codex 工件会遇到格式和转义问题 |

**Key insight:** Phase 1 的价值在于建模和边界，不在于重复造成熟解析工具。
</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### Pitfall 1: 把“能力包”和“工件”混成一个层级
**What goes wrong:** 用户概念和系统内部概念纠缠，导致依赖关系、降级报告和 adapter 输出无法精确表达。  
**Why it happens:** 为了尽快开始实现，直接拿用户看的模块结构做内部模型。  
**How to avoid:** 从第一天就区分 package-level metadata 与 artifact-level graph。  
**Warning signs:** 一个 schema 里同时承担用户安装体验、内部依赖解析、宿主输出细节三种职责。

### Pitfall 2: 作用域模型只写成口头规则
**What goes wrong:** 到 Phase 2/3 开始实现时，只能靠 if-else 拼接优先级，最后无法输出 effective config。  
**Why it happens:** 误以为 `global -> project` 只是简单覆盖，不需要单独建模。  
**How to avoid:** 在 Phase 1 就定义 resolution decision model、source provenance 和 override reason。  
**Warning signs:** 文档里写了优先级，但代码模型里没有字段承载它。

### Pitfall 3: lockfile 只记录版本，不记录决议
**What goes wrong:** 可以“重装同版本”，但无法重现当时的 scope/filter/override 结果。  
**Why it happens:** 把 lockfile 当成 npm/pnpm 风格依赖锁，而不是工具状态快照。  
**How to avoid:** 在 lockfile 中记录来源、checksum、决议结果和 schema version。  
**Warning signs:** rollback 设计必须回读多处源文件才能知道上次生效配置是什么。
</common_pitfalls>

<code_examples>
## Code Examples

Verified patterns from official sources:

### JSON Schema Validation
```typescript
// Source: Ajv official documentation
import Ajv from "ajv";

const ajv = new Ajv({ allErrors: true, strict: true });
const validateManifest = ajv.compile(manifestSchema);

if (!validateManifest(candidate)) {
  throw new Error(ajv.errorsText(validateManifest.errors));
}
```

### Semantic Version Guard
```typescript
// Source: semver package usage pattern
import { satisfies } from "semver";

export function isTargetSupported(targetVersion: string, range: string): boolean {
  return satisfies(targetVersion, range, { includePrerelease: true });
}
```

### JSONC Minimal Edit
```typescript
// Source: jsonc-parser usage pattern
import { modify, applyEdits } from "jsonc-parser";

const edits = modify(sourceText, ["git", "branching_strategy"], "phase", {
  formattingOptions: { insertSpaces: true, tabSize: 2 }
});
const updated = applyEdits(sourceText, edits);
```
</code_examples>

<sota_updates>
## State of the Art (2024-2026)

What's changed recently:

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| 单工具私有配置即系统真相 | canonical model + target rendering | 近两年多工具 AI coding 生态快速分化后更明显 | 统一层不能再依赖单宿主配置格式 |
| “重新跑 installer 就算升级” | lock/state + diff/rollback 成为基础预期 | 多工具生态资产和 plugin/hook/MCP 复杂度上升后 | 统一层必须把状态与回滚前置 |
| 手写轻量脚本管理配置 | schema-driven CLI orchestration | AI coding 工具配置面快速增多后 | Phase 1 必须优先建模，不宜先写脚本堆逻辑 |

**New tools/patterns to consider:**
- `devEngines.runtime` in pnpm — 后续可用于统一 CLI 运行时版本
- `node:sqlite` — 未来状态层可选，但本阶段先抽象接口，不要直接绑死

**Deprecated/outdated:**
- 以单一宿主规则文件结构作为统一层内部模型
- 没有 provenance、only-last-write-wins 的冲突处理
</sota_updates>

<open_questions>
## Open Questions

1. **manifest 是否采用单文件大 schema 还是拆成 package/artifact/resolution 多 schema**
   - What we know: Phase 1 一定需要多种职责分离
   - What's unclear: 最终是否要把用户输入 schema 与内部解析 schema 完全拆开
   - Recommendation: 规划时先按多 schema 家族拆分，不做单个超大 schema

2. **状态层先定义抽象仓储还是直接落 SQLite**
   - What we know: 项目级研究倾向 SQLite，本阶段无需真正实现存储
   - What's unclear: 后续 Phase 4 是否直接使用 `node:sqlite` 还是 fallback 到 `better-sqlite3`
   - Recommendation: 本阶段只定义状态模型和仓储接口，不把实现存储钉死
</open_questions>

<sources>
## Sources

### Primary (HIGH confidence)
- `.planning/research/STACK.md` — 官方文档核验后的 Node / pnpm / JSON Schema / Ajv / SQLite 技术路线
- `.planning/research/ARCHITECTURE.md` — canonical graph、resolution-engine、ownership、data flow
- `.planning/research/SUMMARY.md` — Phase 1 对整体路线的结构性要求
- OpenAI Codex 官方文档（已在项目研究中核验）— `AGENTS.md`、`config.toml`、MCP/插件相关目标工件边界
- Cursor 官方文档（已在项目研究中核验）— rules、MCP、项目/全局配置边界

### Secondary (MEDIUM confidence)
- `.planning/research/PITFALLS.md` — 多生态整合中的命名冲突、黑盒同步与所有权风险
- `.planning/research/FEATURES.md` — `v1` table stakes 对统一 manifest、scope 与 lock/state 的产品要求

### Tertiary (LOW confidence - needs validation)
- 未来 `Claude Code` 的完整模型对 Phase 1 的字段设计会有反向影响，但当前只需为扩展缝留位
</sources>

<metadata>
## Metadata

**Research scope:**
- Core technology: canonical schema、resolution model、lockfile model
- Ecosystem: Codex / Cursor 目标工件边界
- Patterns: capability package、artifact graph、scope layering、resolved snapshot
- Pitfalls: 伪统一抽象、作用域口头规则、弱 lockfile

**Confidence breakdown:**
- Standard stack: HIGH - 项目级研究已基于官方文档核验
- Architecture: HIGH - Phase 1 属于已明确的系统建模工作
- Pitfalls: HIGH - 与项目级研究中的高风险项完全一致
- Code examples: MEDIUM - 为官方/标准用法模式，不是项目内现成代码

**Research date:** 2026-04-14
**Valid until:** 2026-05-14
</metadata>

---
*Phase: 01-capability-model-and-scope-baseline*
*Research completed: 2026-04-14*
*Ready for planning: yes*
