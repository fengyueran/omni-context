# Phase 3: Codex/Cursor 适配与工件规划 - Research

**Researched:** 2026-04-21
**Domain:** target adapter、artifact planning、support report、native passthrough
**Confidence:** MEDIUM

<user_constraints>
## User Constraints (from 03-CONTEXT.md)

### Locked Decisions

### 适配器边界
- **D-01:** Phase 3 adapter 只能消费 canonical contracts、`ImportReport`、冲突决策和 effective config；目标工具特有逻辑不得回流到 importer 或 `resolution-engine`。
- **D-02:** 每个宿主都必须拆为 `capability mapping -> render planning` 两层；前者决定 `native` / `translated` / `degraded` / `unsupported`，后者只产出确定性的规划结果。
- **D-03:** 同一份解析输入必须一次性生成 `Codex CLI` 与 `Cursor` 两侧规划结果，保证差异可比较。

### 输出与可解释性
- **D-04:** 主输出是可检查的规划结果，不是直接写文件。
- **D-05:** 支持报告必须细化到 `artifact x target` 粒度，并解释为什么得到当前支持级别。
- **D-06:** 规划结果必须声明目标路径、工件类型和托管模式，为 Phase 4 的 dry-run / rollback / uninstall 提供稳定输入。

### Native Passthrough 与降级
- **D-07:** 当 artifact 已经是宿主可直接消费的原生形态，优先保留 native passthrough。
- **D-08:** 无法完整映射时必须显式输出 `degraded` 或 `unsupported`，禁止静默丢弃。
- **D-09:** `Codex CLI` 与 `Cursor` 的原生文件形态、层叠与 merge 行为必须按最新官方文档重新复核后再落计划。

### CLI 边界
- **D-10:** Phase 3 CLI 应围绕 `generate` / `inspect` / `report` 这类规划命令设计，不混入 install/sync。
- **D-11:** 规划输出必须确定性、可序列化，后续能直接进入 lockfile、diff preview 与 lifecycle。

### the agent's Discretion
- 共享 target-planning contract 的最终字段名
- `Codex CLI` 与 `Cursor` 支持矩阵的默认分组方式
- CLI 命令名与 `--input` handoff 的具体形态
- 适配器目录拆分粒度
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ADPT-01 | 从同一套统一 manifest 生成 `Codex CLI` 目标工件 | `Codex Findings`、`Recommended Architecture`、`Plan Breakdown` |
| ADPT-02 | 从同一套统一 manifest 生成 `Cursor` 目标工件 | `Cursor Findings`、`Recommended Architecture`、`Plan Breakdown` |
| ADPT-03 | 无法完整抽象时保留目标工具原生配置或原生工件透传 | `Native Passthrough Rules`、`Artifact Matrix` |
| CNFL-03 | 查看 `native` / `translated` / `degraded` / `unsupported` 支持级别 | `Support Report Contract`、`Validation Architecture` |
| MODL-04 | 查看模块实际拥有或声明管理的目标文件路径与工件类型 | `Ownership Planning Contract`、`Plan Breakdown` |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- 回复与文档必须使用中文。
- 规划前必须先给出中文实现计划。
- 可能失败的操作必须有可诊断错误信息。
- 公共 API 必须有详细 JSDoc/TSDoc。
- 目录边界要清晰，`index.ts` 只能做 barrel export。
- 不允许把宿主原生配置格式当作内部 source-of-truth。

## Summary

Phase 3 的正确切入点不是“开始往 `.codex/` 和 `.cursor/` 写文件”，而是先把“目标工件规划”固定成新的中间层 contract。当前代码库已经有 `ArtifactNode`、`SupportStatus`、`EffectiveConfigView` 和 `ResolvedLockfile`，但还没有一个专门表达 “某个 canonical artifact 在某个 target 上最终会生成什么、写到哪、为什么这样写” 的结构。因此本阶段最稳的做法是新增一组 **target-planning contracts**，由它承接 `resolution-engine` 的输出，再分别交给 `codex-cli` 与 `cursor` adapter 生成 inspectable planning result。

截至 **2026-04-21** 复核的官方文档，`Codex CLI` 与 `Cursor` 的共同点足够支撑统一规划，但并不足以支撑“统一文件格式”。两侧都存在 project/global 分层、AGENTS/Rules 这类持久指令面、以及 MCP 配置面；但具体工件格式并不相同：Codex 以 `AGENTS.md`、`.codex/config.toml`、skills 等 surface 为核心，而 Cursor 以 `.cursor/rules/*.mdc`、项目根 `AGENTS.md` 替代面和 `.cursor/mcp.json` 为核心。因此 Phase 3 应把宿主共享逻辑限定在 **输入 contract、support classification、ownership plan、diagnostics** 四个层面，而不是试图统一目标文件本身。

**Primary recommendation:** 先实现 `TargetPlanningInput -> TargetArtifactPlan[] -> SupportReport` 这条共享链路，再分别交付 `codex-cli` 与 `cursor` 两个薄 adapter。对已经是宿主原生形态的 artifact，直接走 `native-passthrough`；对需要聚合或编译后才能落到宿主 surface 的，显式标记为 `translated`；对只保留一部分语义的，标为 `degraded`；对没有可信映射的，标为 `unsupported` 并给出 reason code。

## Official Findings

### Codex Findings

根据 OpenAI 官方 `AGENTS.md` 指南，Codex 会在启动时构建 instruction chain：先读取全局 `~/.codex/AGENTS.override.md` 或 `~/.codex/AGENTS.md`，再从项目根到当前目录逐级读取 `AGENTS.override.md`、`AGENTS.md` 以及 fallback 文件名；越靠近当前目录的文件越后出现、优先级越高。文档还明确指出组合后的 project instructions 有默认大小上限，并允许通过 `project_doc_fallback_filenames` 与 `project_doc_max_bytes` 调整。

根据 OpenAI 官方配置参考与 MCP 文档，Codex 使用 `~/.codex/config.toml` 和项目级 `.codex/config.toml` 作为配置入口；项目若被标记为 untrusted，则 project-scoped `.codex/` 层会被跳过。MCP 服务器通过 `[mcp_servers.<name>]` table 进入 `config.toml`。这意味着 Phase 3 不能简单宣称 “生成了 `.codex/config.toml` 就等于生效”，support report 里必须同时带上 `project-trust-required` 这类解释。

根据 OpenAI 官方 skills 文档，Codex skill 至少以 `SKILL.md` 为中心，可带 `scripts/`、`references/`、`assets/`，并可选 `agents/openai.yaml`。这说明 skill 对 Codex 是明确的一等 surface，适合被 Phase 3 规划为 native artifact family，而不是强行编译成别的格式。

**Codex implications:**
- `AGENTS.md`、`.codex/config.toml`、`.codex/skills/<slug>/...` 应作为 Phase 3 的一等目标工件。
- `mcp-server` 类 canonical artifact 最自然的落点是 `.codex/config.toml` 内的 `[mcp_servers.*]` entries，因此默认是 `translated`，不是独立文件。
- 只有当 source artifact 已经是 `.codex/config.toml` 或 skill bundle 原生路径时，才应标记为 `native-passthrough`。
- 对 project config 的支持说明里必须带 trust gate 诊断，否则 support report 会误导用户。

### Cursor Findings

根据 Cursor 官方 rules 文档，Cursor 当前推荐 `Project Rules` 放在 `.cursor/rules/*.mdc`；项目根 `AGENTS.md` 只是简单替代面，且在当前文档里仍标注为 **root-level only、no scoping、single file**。`.cursorrules` 仍支持但已弃用。这意味着 Phase 3 对 Cursor 的首选输出应是 `.cursor/rules/*.mdc`，而不是继续把 `.cursorrules` 当主目标格式。

根据 Cursor 官方 MCP 文档，项目级 MCP 配置在 `.cursor/mcp.json`，全局配置在 `~/.cursor/mcp.json`；同一文档还给出了 `mcpServers` JSON 结构。Cursor CLI 文档进一步说明，CLI 与编辑器共享同一套 MCP 配置，并且 CLI 还会读取项目根 `AGENTS.md` 与 `CLAUDE.md`，将其和 `.cursor/rules` 一起作为规则来源。

以上信息支持一个重要推断：**Cursor 适配最稳的原生面是 `.cursor/rules/*.mdc` 与 `.cursor/mcp.json`，而不是把所有 instruction 强压到根 `AGENTS.md`。** 根 `AGENTS.md` 可以保留为 passthrough 入口，但不应作为默认编译目标，因为它缺少 scoping 与多文件组合能力。

**Cursor implications:**
- `instruction` 与可文本化的 `skill` 更适合落为 `.cursor/rules/<slug>.mdc`，默认分别标记为 `translated` 或 `degraded`。
- `.cursor/rules/*.mdc` 与 `.cursor/mcp.json` 应是 Phase 3 Cursor adapter 的主输出。
- `AGENTS.md` 只适合作为 root-level passthrough / overlay，不适合作为一般化规则容器。
- `.cursorrules` 不应再被规划为生成目标。

## Recommended Architecture

### Shared Planning Contract

新增一层 target-planning contract，输入不直接绑定某个宿主文件格式，而是绑定当前系统已经拥有的 canonical 结果：

- `resolvedGraph: ArtifactNode[]`
- `effectiveConfig: EffectiveConfigView[]`
- `supportOutcomes: ResolutionDecision[]`
- `ownershipClaims: OwnershipClaim[]`
- `targetFilter: TargetId[]`
- `sourceSummary` 与 `manifestDigest`

输出固定为 inspectable planning result：

- `TargetArtifactPlan`
- `TargetSupportExplanation`
- `TargetOwnershipView`
- `TargetPlanningReport`

建议把 `renderMode` 与 `supportStatus` 分开，前者表达 “如何落地”，后者表达 “支持质量”：

- `renderMode`: `native-passthrough` | `translated-file` | `aggregated-overlay` | `unrenderable`
- `supportStatus`: `native` | `translated` | `degraded` | `unsupported`

### Adapter Layering

每个宿主都拆成两层：

1. `map-<target>-support.ts`
   - 只看 canonical artifact 与当前 target。
   - 产出 `supportStatus`、`renderMode`、`reasonCode`、`outputPathCandidates`。
   - 不生成最终文件内容。

2. `plan-<target>-artifacts.ts`
   - 基于 support mapping 产出确定性 `TargetArtifactPlan[]`。
   - 负责排序、path ownership 映射、native passthrough 选择、report-friendly diagnostics。
   - 不写磁盘。

这样能保证 target-specific 决策不污染共享 use case，也方便 Wave 2 把 `codex-cli` 与 `cursor` 两个 adapter 并行做掉。

### Native Passthrough Rules

只有满足以下条件时才允许 native passthrough：

1. source artifact 已经是宿主可直接消费的文件或目录形态；
2. passthrough 后不会丢失 provenance；
3. passthrough 不会破坏 ownership 解释；
4. passthrough 不依赖 Phase 4 才会存在的 merge side effects。

Phase 3 中应明确支持以下 passthrough 样例：

| Target | Source shape | Planned path | Support |
|--------|--------------|--------------|---------|
| `codex-cli` | `AGENTS.md` | `AGENTS.md` | `native` |
| `codex-cli` | `.codex/config.toml` | `.codex/config.toml` | `native` |
| `codex-cli` | `skills/<slug>/SKILL.md` (+ bundle files if present) | `.codex/skills/<slug>/...` | `native` |
| `cursor` | `.cursor/rules/<name>.mdc` | `.cursor/rules/<name>.mdc` | `native` |
| `cursor` | `.cursor/mcp.json` | `.cursor/mcp.json` | `native` |
| `cursor` | root `AGENTS.md` | `AGENTS.md` | `native` with root-only constraint |

### Artifact Matrix

下表是本阶段最稳妥的默认支持矩阵，未列出的强制进入显式 `degraded` / `unsupported`：

| Artifact Kind | Codex CLI | Cursor | Notes |
|---------------|-----------|--------|-------|
| `instruction` | `native` to `AGENTS.md` or `translated` overlay | `translated` to `.cursor/rules/*.mdc`; root `AGENTS.md` only for passthrough | Cursor 根 `AGENTS.md` 不适合作为默认容器 |
| `skill` | `native` to `.codex/skills/<slug>/...` | `degraded` to `.cursor/rules/<slug>.mdc` only when text-only; otherwise `unsupported` | 这是明确的跨宿主语义折损点 |
| `mcp-server` | `translated` into `.codex/config.toml` | `translated` into `.cursor/mcp.json` | 目标文件路径清晰，可稳定解释 |
| `template` | `native` if source is `.codex/config.toml`; otherwise target-specific decision | `native` if source is `.cursor/*`; otherwise target-specific decision | `template` 是 passthrough 优先类 |
| `agent` | `degraded` or `unsupported` unless future Codex adapter细化 | `unsupported` in Phase 3 | 先诚实报 unsupported，不做拍脑袋翻译 |
| `command` | `unsupported` | `unsupported` | CLI 命令族不应伪装成 rules |
| `doc` | `unsupported` by default | `unsupported` by default | 仅作为 provenance 附件，不进入 target plan |

这张矩阵不是“最终产品声明”，而是当前阶段可防守的默认策略；任何例外都必须带 reason code，而不是散落在 adapter 里写特判。

### Ownership Planning Contract

建议不要在 Phase 3 重造 ownership 概念，而是直接复用 `ResolvedLockfile.OwnershipClaim.mode`：

- `authoritative-state`
- `generated-artifact`
- `user-owned-overlay`

每个 `TargetArtifactPlan` 都应产出：

- `outputPath`
- `artifactType`
- `ownershipMode`
- `deleteOnUninstall`
- `selectedSource`
- `inputArtifacts[]`

这样 `MODL-04` 不需要等到 Phase 4 才成立，用户在规划阶段就能看到每个 artifact 将声明哪些路径 ownership。

### Support Report Contract

建议报告最小字段如下：

- `artifactId`
- `artifactKind`
- `target`
- `supportStatus`
- `renderMode`
- `reasonCode`
- `reason`
- `plannedPaths[]`
- `ownershipMode`
- `sourceRef`

其中 `reasonCode` 要可程序化，例如：

- `project-trust-required`
- `cursor-root-agents-is-unscoped`
- `skill-scripts-not-portable-to-cursor`
- `mcp-entry-rendered-into-shared-config`
- `no-native-surface-for-command`

这会直接支撑后续 `report support` 命令与 Phase 4 doctor/diff explain。

## Standard Stack For Phase 3

本阶段不需要新增重型依赖，现有依赖已经够用：

- `@iarna/toml`：生成/读取 `.codex/config.toml`
- `jsonc-parser`：最小 diff 方式处理 `.cursor/mcp.json`
- `gray-matter`：生成 `.cursor/rules/*.mdc` frontmatter
- `Ajv`：新增 planning contracts validator
- `Vitest`：contract、adapter、CLI report 测试

## Validation Architecture

### Test Layers

1. **Contract tests**
   - 验证 `TargetArtifactPlan`、`TargetPlanningReport` schema 与 validator。
   - 确保排序、字段约束、support enum、ownership enum 不漂移。

2. **Adapter unit tests**
   - `codex-cli` 与 `cursor` 各自有独立 fixture。
   - 验证 `artifact kind -> supportStatus -> outputPath` 的映射。
   - 验证 native passthrough 与 `degraded` / `unsupported` reason code。

3. **Use case / command integration tests**
   - 从 `ImportReport` / resolved snapshot fixture 走到 planning result。
   - 覆盖 `generate` / `report` 命令与格式化输出。

4. **Manual verification**
   - 用最新官方文档核对 `Codex` trust gate、`Cursor` root-only `AGENTS.md` 与 `.cursor/rules` / `.cursor/mcp.json` 的当前行为。

### Quick Feedback Loop

- 快速验证：`pnpm test -- tests/contracts/target-artifact-plan.test.ts tests/target-adapters/codex-cli/plan-codex-artifacts.test.ts tests/target-adapters/cursor/plan-cursor-artifacts.test.ts tests/commands/generate-targets.test.ts`
- 全量验证：`pnpm test && pnpm typecheck && pnpm lint`
- 文档类改动也必须至少过 contract + adapter 层测试，因为本阶段文档和代码 contract 强绑定。

### Wave Strategy

- **Wave 1:** 共享 planning contract 与 use case skeleton
- **Wave 2:** `codex-cli` adapter、`cursor` adapter 并行
- **Wave 3:** `generate/report` 命令、格式化输出、文档与回归测试

## Recommended Plan Breakdown

### Plan 03-01
固定 `TargetPlanningInput`、`TargetArtifactPlan`、validator、shared use case skeleton，并补一份中文设计文档 `docs/target-artifact-planning.md`。这一步必须先落，因为 Phase 2 已经证明 contract-first 是当前仓库的稳定演进方式。

### Plan 03-02
实现 `codex-cli` adapter，覆盖 `AGENTS.md`、`.codex/config.toml`、skill bundle 与 MCP entry 的规划输出，同时把 trust gate 诊断写进 support report。

### Plan 03-03
实现 `cursor` adapter，覆盖 `.cursor/rules/*.mdc`、root `AGENTS.md` passthrough、`.cursor/mcp.json`，并明确 text-only skill 到 rules 的 `degraded` 策略。

### Plan 03-04
把共享 use case 与两个 adapter 接到 `generate` / `report` CLI surface，输出 inspectable plan/report，并补回归测试与中文文档。

## Risks And Mitigations

### Risk 1: 过早把 target-specific merge 逻辑做进 planner

**Mitigation:** planner 只声明目标路径、ownership mode 和 render mode；真正的 merge/apply 放到 Phase 4。

### Risk 2: 把 Cursor 根 `AGENTS.md` 当通用容器

**Mitigation:** 默认用 `.cursor/rules/*.mdc`；根 `AGENTS.md` 仅作为 native passthrough 或显式 root-only overlay。

### Risk 3: Codex project config 规划结果被误解为“必然生效”

**Mitigation:** support report 对 `.codex/config.toml` 必须带 `project-trust-required` reason code。

### Risk 4: 把 skill 粗暴翻译成 Cursor rule，丢失脚本/引用资源语义

**Mitigation:** 只有 text-only skill 允许进入 `degraded`；带 `scripts/`、`agents/`、`assets/` 依赖的 skill 默认 `unsupported`，并保持显式 diagnostics。

## Sources

### Primary
- OpenAI Codex `AGENTS.md` Guide — https://developers.openai.com/codex/guides/agents-md
- OpenAI Codex Config Reference — https://developers.openai.com/codex/config-reference
- OpenAI Codex MCP — https://developers.openai.com/codex/mcp
- OpenAI Codex Skills — https://developers.openai.com/codex/skills
- Cursor Rules — https://docs.cursor.com/en/context
- Cursor MCP — https://docs.cursor.com/en/context/mcp
- Cursor CLI — https://docs.cursor.com/en/cli/using

### Project references
- `.planning/PROJECT.md`
- `.planning/ROADMAP.md`
- `.planning/REQUIREMENTS.md`
- `.planning/STATE.md`
- `.planning/phases/03-codex-cursor/03-CONTEXT.md`
- `docs/canonical-contracts.md`
- `docs/import-and-conflict-resolution.md`
- `src/domain/contracts/artifact-node.ts`
- `src/domain/contracts/support-status.ts`
- `src/domain/contracts/effective-config-view.ts`
- `src/domain/contracts/resolved-lockfile.ts`

---
*Research completed: 2026-04-21*
*Ready for planning: yes*
