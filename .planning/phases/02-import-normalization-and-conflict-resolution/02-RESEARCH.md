# Phase 2: 导入、规范化与冲突决策 - Research

**Researched:** 2026-04-17
**Domain:** source provider、GitHub/local import、canonical normalization、diagnostics、central conflict resolution
**Confidence:** MEDIUM

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

### 导入源模型
- **D-01:** 导入链路按 `ingest -> normalize` 两段拆分实现；ingest 只负责读取本地目录或 GitHub 仓库原始内容，normalize 只负责转换为 canonical model，禁止把读取逻辑和内部建模耦合在一起。
- **D-02:** 本地目录与 GitHub 仓库统一收敛为同一种 source provider 语义，至少包含 `provider`、`ref`、可选 `subpath`、可复现版本锚点与采集元信息，避免后续解析层再区分“来自磁盘还是来自远端”。
- **D-03:** `everything-claude-code` 作为首个 GitHub 输入源时，应被视为外部 source provider 的验证样本，而不是特殊分支或硬编码例外。

### 规范化与诊断输出
- **D-04:** 导入结果必须同时输出三类信息：来源信息与 provenance、已识别能力摘要、未识别内容/跳过内容诊断；这三类输出缺一不可。
- **D-05:** manifest/schema 校验结果必须在导入阶段显式暴露，不能延迟到安装阶段才报错；错误信息应尽量定位到具体字段或路径。
- **D-06:** 规范化输出应区分“成功映射”“部分映射”“未映射”三种状态，为后续 `degraded` 与 `unsupported` 判断提供前置依据。

### 冲突检测边界
- **D-07:** 冲突检测至少覆盖命名冲突、路径冲突、版本冲突和目标工具能力冲突，并统一进入中央 `resolution-engine`，不能分散到 adapter 或 importer 各自处理。
- **D-08:** 命名冲突默认拒绝静默覆盖，优先要求显式 `rename` 或 namespace 化；路径冲突若会影响 ownership 或写入正确性，应直接升级为 `hard-fail`。
- **D-09:** 目标能力冲突与不完整映射要沿用 Phase 1 已锁定的 `native` / `translated` / `degraded` / `unsupported` 语义，并把风险等级与是否允许继续明确分开建模。

### 交互式决策流程
- **D-10:** `v1` 冲突解决流程以交互式策略为默认，首批必须支持 `skip`、`rename`、`override`；如需扩展 `vendor` 等策略，可作为 planner 的实现裁量，但不能替代这三项最小集合。
- **D-11:** 每个冲突决策都必须能追溯到来源模块、冲突类型、选择动作与最终 effective config 结果，便于后续 diff、rollback 与 doctor 复盘。
- **D-12:** CLI 交互层应提供推荐方案，但最终输出必须保留“为什么是这个结果”的来源说明，不能只给最终值不给 provenance。

### the agent's Discretion
- source provider 的具体 TypeScript 接口拆分方式，以及是否额外引入 fetch/cache 层抽象
- 诊断输出的数据结构是单一 report 还是按 ingest/normalize/conflict 分段 report
- 冲突决策在 CLI 中采用单步 prompt 还是 plan-first 的多步确认形式
- `rename` 策略采用 alias table、namespace 前缀还是目标侧局部重命名的具体实现

### Deferred Ideas (OUT OF SCOPE)
- `vendor` 作为额外冲突策略可以在规划时评估，但不作为本阶段必须交付的最小能力
- 反向导入整个生态仓库并自动生成完整 portable module skeleton — 价值高，但更适合 `v1.1+`
- 最终目标工件生成与宿主侧文件落盘 — 属于 Phase 3 / Phase 4，不在本阶段展开
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| IMPT-01 | 用户可以从本地目录导入模块并转换为系统内部统一表示 | `Architecture Patterns` 中的 `SourceProvider -> SourceSnapshot -> Recognizer -> Normalizer` 管线、`Code Examples` 的本地/远端统一 provider 接口 |
| IMPT-02 | 用户可以从 GitHub 仓库导入模块并转换为系统内部统一表示 | `Standard Stack` 的 Node fetch + archive/import 组合、`Architecture Patterns` 的 commit-pinned GitHub provider、`Common Pitfalls` 的 archive-first 建议 |
| IMPT-03 | 用户可以在导入后看到模块的来源信息、可识别能力和未识别内容的诊断结果 | `Architecture Patterns` 的分段 diagnostics report、`Code Examples` 的 Ajv error mapping、`Common Pitfalls` 的 unmapped visibility |
| IMPT-04 | 用户可以在导入阶段校验模块 manifest 是否满足系统 schema 要求 | `Standard Stack` 的 Ajv 方案、`Don't Hand-Roll` 的 schema validator 约束、`Code Examples` 的 `instancePath`/`schemaPath` 错误映射 |
| CNFL-01 | 用户可以在安装前检测模块之间的命名冲突、路径冲突、版本冲突和目标工具能力冲突 | `Architecture Patterns` 的 central `resolution-engine`、`Don't Hand-Roll` 的 semver/parser 组合、`Common Pitfalls` 的 risk/support 分离 |
| CNFL-02 | 用户可以在冲突出现时通过交互式流程选择 `skip`、`rename`、`override` 或等效解决策略 | `Standard Stack` 的 `@inquirer/prompts`、`Architecture Patterns` 的 alias-based rename 决策记录、`Code Examples` 的 prompt/cancel 模式 |
| CNFL-04 | 用户可以查看最终生效配置的来源说明，知道某个结果来自哪个模块和哪条决策 | `Architecture Patterns` 的 decision ledger + effective config 解释视图、`Common Pitfalls` 的 destructive rename/provenance 丢失警告 |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- 所有文档必须使用中文。
- 规划类任务先给实现计划，再进入实现。
- 文件和目录必须使用 Kebab Case；`index.ts/js/tsx` 仅允许作为导出入口。
- 禁止硬编码密钥、令牌、密码、IP、证书等敏感值；配置必须来自环境变量或配置文件。
- 可能失败的操作必须有错误处理和可诊断信息。
- 公共 API 必须有详细 JSDoc/TSDoc。
- 修改代码或文档前优先走 GSD 工作流，并保持 `.planning/` 同步。
- 实现默认走 TDD，目标覆盖率不低于 80%。
- 提交前至少完成测试、类型检查、lint 和安全基线审查。
- 功能分支合并主分支时建议使用 `--no-ff` 保留历史。

## Summary

Phase 2 的关键不是“把文件读进来”，而是把外部生态仓库转成一个可重复、可解释、可冲突求值的中间快照。结合 GitHub 当前官方文档、Ajv 当前错误对象能力，以及 `everything-claude-code` 的实际仓库结构，最稳的方案是把导入链路固定为 `source-provider -> source-snapshot -> recognizer -> normalizer -> diagnostics -> resolution-engine`。其中 GitHub provider 不应走 HTML 抓取或 repo-wide Contents API 递归抓取，而应优先走 **commit-pinned archive snapshot**，只把 Contents API 用于 README、轻量元数据或补充下载 URL。

`everything-claude-code` 当前已经不是一个“只有 skills/ 和 agents/ 的简单仓库”，而是一个包含 `AGENTS.md`、`.codex/`、`.cursor/`、`.claude-plugin/`、`manifests/`、`mcp-configs/`、`skills/`、`commands/`、`hooks/`、脚本与安装清单的多表面仓库。Phase 2 不能假设“目录名 = 能力类型”。规划时应先实现 **显式清单优先识别**，即优先消费 `plugin.json`、`install-modules.json`、`install-components.json`、`install-profiles.json` 这类已有 manifest；剩余部分再由约定式 recognizer 处理，并把无法识别或故意跳过的内容明确落入 diagnostics。

冲突决策层必须把“支持级别”和“风险/是否阻断”保持分离，这一点已经由 Phase 1 contract family 固定。规划时建议把 `rename` 实现成 **alias/namespace 决策记录**，而不是直接改写导入对象原始 ID。否则 provenance、effective config、后续 lockfile 和 rollback 都会失真。

**Primary recommendation:** 用“archive-first 的 GitHub provider + manifest-aware recognizer registry + 中央 `resolution-engine` + alias-based `rename` ledger”作为 Phase 2 的实现主线，不为 `everything-claude-code` 写任何硬编码分支。

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node.js | 24.x LTS（本机 `v24.13.0`） | `fetch`、流式下载、临时目录、哈希、文件遍历 | 项目已锁定 Node 24 路线；Phase 2 不需要额外 HTTP 客户端即可完成本地/GitHub provider。 |
| `@oclif/core` | 4.10.5（npm modified `2026-04-04`） | `import` / `inspect` / `resolve-conflicts` 等 CLI 命令入口 | 项目技术方向已锁定 `oclif`；Phase 2 首次引入交互式导入与冲突决策，直接落在命令层最稳。 |
| `ajv` | 8.18.0（npm modified `2026-02-20`） | manifest/schema 校验、错误对象映射 | 当前官方文档明确支持 draft 2020-12、`allErrors` 和 `instancePath`/`schemaPath` 错误定位，正好满足 IMPT-04。 |
| `@inquirer/prompts` | 8.4.1（npm modified `2026-04-07`） | `skip` / `rename` / `override` 交互式选择 | 官方 README 已是模块化 prompt API，内置取消、`AbortSignal` 和 select/checkbox/confirm 场景，不必自己写 `readline` 状态机。 |
| `semver` | 7.7.4（npm modified `2026-03-19`） | 版本冲突检测、范围相交、推荐 override 说明 | 版本范围、预发布和兼容边界过多，不能自己 parse。 |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `jsonc-parser` | 3.3.1（npm modified `2026-03-10`） | 解析/最小化编辑 JSONC 配置载荷 | 当 importer 需要识别含注释的配置或后续需要保留位置/片段信息时使用。 |
| `@iarna/toml` | 2.2.5（npm modified `2023-07-15`） | 解析 `.codex/config.toml` 等 TOML 工件 | Phase 2 仍然只做导入和规范化，但若要识别 Codex 配置类 artifact，这是当前稳定选项。 |
| GitHub REST Contents + Archive endpoints | API version `2026-03-10` | GitHub 公私有仓库内容读取、README 读取、zip/tar archive 下载 | Contents API 适合轻量元数据与单文件；archive endpoint 适合大仓库快照导入。 |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| archive-first GitHub import | recursive Contents API crawl | Contents API 有目录 `1000` 项上限、`download_url` 会过期、大目录和大文件限制更明显；ECC 这类大仓库更适合 archive snapshot。 |
| `@inquirer/prompts` | 手写 `readline` / `process.stdin` 状态机 | 取消、超时、箭头选择、`ctrl+c` 清理和测试注入都会变复杂。 |
| `semver` | 手写版本比较 | 很快会在预发布、范围交集和松散输入上出错。 |
| explicit manifest first recognizers | 纯目录命名 heuristics | ECC 已有 `plugin.json` 与 `install-*.json`，忽略这些显式清单只会降低识别率。 |

**Installation:**
```bash
pnpm add @oclif/core@4.10.5 @inquirer/prompts@8.4.1 semver@7.7.4 jsonc-parser@3.3.1 @iarna/toml@2.2.5
```

**Version verification:** 已通过 `npm view` 校验 `@oclif/core`、`ajv`、`@inquirer/prompts`、`semver`、`jsonc-parser`、`@iarna/toml` 的当前版本与最近修改时间。当前仓库自带 `ajv@8.18.0`，可直接复用。

## Architecture Patterns

### Recommended Project Structure

```text
src/
├── application/
│   └── use-cases/                 # import-local, import-github, inspect-import, resolve-conflicts
├── import-pipeline/
│   ├── source-providers/          # local-source-provider, github-source-provider
│   ├── source-snapshots/          # raw tree snapshot + source metadata
│   ├── recognizers/               # explicit-manifest, convention-based recognizers
│   ├── normalizers/               # snapshot -> CapabilityPackage / ArtifactNode
│   ├── diagnostics/               # schema, mapped/partial/unmapped, skipped
│   └── index.ts                   # barrel only
├── resolution-engine/
│   ├── conflict-detectors/        # name/path/version/target conflicts
│   ├── decision-policies/         # recommended action selection
│   ├── decision-ledger/           # skip/rename/override records
│   ├── effective-config/          # projected explanation view
│   └── index.ts                   # barrel only
├── domain/
│   └── contracts/                 # existing canonical contracts
└── shared/
    ├── archive/                   # temp extraction, hashing, text/binary detection
    ├── parsers/                   # json/jsonc/toml/markdown helpers
    └── errors/
```

### Pattern 1: `SourceProvider -> SourceSnapshot`

**What:** 本地目录和 GitHub 仓库都只负责产出统一 `SourceSnapshot`，它是原始输入快照，不包含 canonical 决策。

**When to use:** 所有 source provider 都必须遵循；GitHub provider 不得直接产出 `CapabilityPackage`。

**Planning guidance:**
- `provider` 统一为 `local` / `github`。
- `ref` 保留用户输入值，`resolvedRef` 固定为 commit SHA 或本地内容摘要。
- `subpath` 是可选过滤器，不是 provider 分支。
- 快照层就记录文件类型、相对路径、大小、是否文本、hash、原始来源 URL/路径。

**Example:**
```typescript
export interface SourceSnapshot {
  provider: "local" | "github";
  ref: string;
  resolvedRef: string;
  subpath?: string;
  fetchedAt: string;
  entries: SnapshotEntry[];
}

export interface SnapshotEntry {
  path: string;
  kind: "file" | "dir";
  size: number;
  sha256?: string;
  text?: string;
  binary: boolean;
}
```

### Pattern 2: archive-first GitHub provider

**What:** GitHub provider 先把 `owner/repo@ref` 解析到 commit SHA，再下载对应 archive 到临时目录，最后本地遍历快照。

**When to use:** 默认用于完整 repo import，尤其是 `everything-claude-code` 这类大仓库。

**Why this is the standard path:**
- GitHub 官方说明 Contents API 目录有 `1000` 项上限，且 `download_url` 只适合一次性下载。
- GitHub 官方同时说明若需要可重复的内容快照，应使用 archive endpoint 并以 commit ID 作为 `ref`。

**Recommended steps:**
1. 解析用户输入的 `owner/repo[#ref][:subpath]`。
2. 解析 `ref -> commit SHA`，把 SHA 写入 provenance。
3. 调用 `tarball/{sha}` 或 `zipball/{sha}` 下载快照。
4. 落到临时目录并遍历。
5. 只对 README、manifest 或补充元数据场景使用 Contents API。

### Pattern 3: explicit-manifest first recognizer registry

**What:** recognizer 先识别仓库已有 manifest/metadata，再回退到目录约定和文件命名 heuristics。

**When to use:** 从 Phase 2 的第一版就要这样做，尤其对 ECC 样本仓库。

**Recognizer order:**
1. `.claude-plugin/plugin.json`、`manifests/install-modules.json`、`manifests/install-components.json`、`manifests/install-profiles.json`
2. `AGENTS.md`、`agents/*.md`、`skills/*/SKILL.md`、`commands/*.md`
3. `.codex/config.toml`、`.cursor/*`、`mcp-configs/*`
4. 其余文件归入 `partial` 或 `unmapped`

**Key rule:** recognizer 返回的不是“成功/失败”二元值，而是 `mapped` / `partial` / `unmapped`。

### Pattern 4: segmented diagnostics report

**What:** diagnostics 要分成 `source`、`recognition`、`schema`、`conflicts` 四段，而不是只有一串 message。

**When to use:** 所有导入结果和 dry-run inspection 都应统一返回。

**Recommended report shape:**
- `source`: provider、原始 ref、resolved ref、subpath、entry counts
- `recognition`: mapped/partial/unmapped artifacts、skipped files、unknown folders
- `schema`: Ajv 校验是否通过、具体 `instancePath`/`schemaPath`
- `conflicts`: name/path/version/target conflicts、推荐动作、risk

### Pattern 5: alias-based rename ledger

**What:** `rename` 不直接改写原始 artifact ID，而是记录为“原始 ID -> 最终别名/namespace”的决策。

**When to use:** 任何命名冲突都应通过 ledger 记录，而不是在 normalizer 里偷偷重命名。

**Why:** 这样才能同时保留：
- 原始 provenance
- 最终 effective config 名称
- lockfile 可复盘性
- 后续 uninstall/rollback 的稳定映射

**Example:**
```typescript
export interface RenameDecision {
  conflictKey: string;
  originalArtifactId: string;
  finalArtifactId: string;
  strategy: "rename";
  reason: string;
  sourceRef: string;
}
```

### Anti-Patterns to Avoid

- **ECC special case importer:** 不要把 `everything-claude-code` 写成 `if repo === ...` 的专用分支，应该用它来验证通用 recognizer 组合。
- **Importer 直接产出 canonical model:** 这样会把读取细节和建模细节耦合，后面无法复用 diagnostics。
- **递归 Contents API 作为主路径:** 对大仓库会引入速率限制、目录上限和下载 URL 过期问题。
- **`rename` 直接改原始 ID:** 这会污染 provenance，并破坏 future diff/rollback。
- **adapter 侧补冲突:** Phase 2 的 conflict 结果必须在 target 渲染前就固定。

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| manifest/schema 校验 | 手写字段判空和层层 `if` | `ajv` | `allErrors`、`instancePath`、`schemaPath`、keyword params 都是现成能力。 |
| 版本冲突判断 | 手写版本字符串比较 | `semver` | 范围交集、预发布和不规范输入边界太多。 |
| CLI 决策流程 | 手写 `readline` 状态机 | `@inquirer/prompts` | 选择、确认、取消、超时和测试注入已成熟。 |
| JSONC/TOML 解析 | 正则切片 | `jsonc-parser` / `@iarna/toml` | 配置文件一旦带注释或嵌套结构，手写解析会迅速失真。 |
| GitHub 仓库抓取 | 抓 HTML 页面或拼接 raw URL | GitHub REST Contents / archive endpoints | 官方 API 已给出 README、contents、tarball/zipball 和权限边界。 |

**Key insight:** Phase 2 真正该自己写的是 canonical mapping、diagnostics 聚合和冲突决策策略，不是底层 parser、prompt 或 semver 算法。

## Common Pitfalls

### Pitfall 1: 用 branch/tag 当唯一锚点

**What goes wrong:** 同一个 `main` 或 tag 下次导入内容可能不同，导致 lockfile 和 provenance 失去可重复性。

**Why it happens:** GitHub 官方明确说明 branch/tag 可以移动；需要 commit ID 才能保证快照内容稳定。

**How to avoid:** 保留用户输入 `ref`，但在 source snapshot 中同时记录 `resolvedRef = commit SHA`，archive 下载和后续 provenance 都用 SHA。

**Warning signs:** 导入报告里只有 `main`，没有 commit SHA；同一输入生成的结果无法稳定复现。

### Pitfall 2: 把 Contents API 当大仓库遍历器

**What goes wrong:** 导入大型仓库时请求数激增、遇到目录上限、部分大文件无法返回内容，最终 diagnostics 不完整。

**Why it happens:** GitHub docs 明确写了目录 `1000` 项上限、`download_url` 过期和大文件限制。

**How to avoid:** archive-first；Contents API 仅做 README、单文件元数据或补充下载。

**Warning signs:** GitHub provider 里有 repo-wide 递归 `contents/*` 请求；实现依赖缓存 `download_url`。

### Pitfall 3: 只输出“识别成功”的部分

**What goes wrong:** 导入看似成功，但用户不知道哪些文件被跳过、哪些目录没识别、哪些 schema 没通过。

**Why it happens:** 常见 importer 只追求生成 canonical object，不把“未映射”当成一等输出。

**How to avoid:** diagnostics 强制包含 `mapped`、`partial`、`unmapped`、`skipped` 计数和明细。

**Warning signs:** CLI 只有 “Imported 1 module” 之类摘要；没有 skipped/unmapped 列表。

### Pitfall 4: `rename` 通过直接改 ID 实现

**What goes wrong:** 冲突当下看似解决了，但后续 effective config、lockfile、rollback 和来源解释都找不到原始身份。

**Why it happens:** 实现方便，尤其在 normalizer 阶段最容易直接篡改导入对象。

**How to avoid:** 使用 alias table 或 rename ledger，让原始 ID 与最终 ID 并存。

**Warning signs:** 决策记录里只剩最终名，没有原始 artifact ID；effective config 解释不到原始来源。

### Pitfall 5: 把 `supportStatus` 和 `risk` 混成一个字段

**What goes wrong:** `degraded` 被错误当成阻断，或 `unsupported` 但没有标成高风险失败，导致决策层语义混乱。

**Why it happens:** 很多系统会把“能否继续”简化成布尔值，忽略映射质量和阻断策略是两个维度。

**How to avoid:** 严格复用 Phase 1 的 `supportStatus` + `risk` 双轴模型；conflict detector 只补充事实，policy 层决定是否允许继续。

**Warning signs:** 冲突输出里只有 `status`，没有 `risk`；或 `hard-fail` 被塞进 support status。

## Code Examples

Verified patterns from official sources:

### GitHub archive-first provider skeleton

```typescript
// Source:
// - https://docs.github.com/en/rest/repos/contents
// - https://docs.github.com/repositories/working-with-files/using-files/downloading-source-code-archives
export async function importGithubSnapshot(input: {
  owner: string;
  repo: string;
  ref: string;
}): Promise<SourceSnapshot> {
  const resolvedRef = await resolveCommitSha(input);
  const archiveUrl = `https://api.github.com/repos/${input.owner}/${input.repo}/tarball/${resolvedRef}`;

  const response = await fetch(archiveUrl, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2026-03-10",
    },
  });

  if (!response.ok || !response.body) {
    throw new Error(`GitHub archive download failed: ${response.status}`);
  }

  const extractedRoot = await extractTarballToTempDir(response.body);
  const entries = await walkSnapshotEntries(extractedRoot);

  return {
    provider: "github",
    ref: `${input.owner}/${input.repo}#${input.ref}`,
    resolvedRef,
    fetchedAt: new Date().toISOString(),
    entries,
  };
}
```

### Ajv diagnostics with `allErrors` and `instancePath`

```typescript
// Source:
// - Context7 /websites/ajv_js
// - https://ajv.js.org/options
// - https://ajv.js.org/api.html
import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";

const ajv = new Ajv2020({ allErrors: true, strict: false });
const validate = ajv.compile(capabilityPackageSchema);

export function validateManifest(input: unknown): string[] {
  const valid = validate(input);

  if (valid) {
    return [];
  }

  return (validate.errors ?? []).map((error: ErrorObject) => {
    const path = error.instancePath || "/";
    const keyword = error.keyword;
    const details =
      "missingProperty" in error.params
        ? ` missingProperty=${String(error.params.missingProperty)}`
        : "";

    return `${path} ${keyword}: ${error.message ?? "validation error"}${details}`;
  });
}
```

### Interactive conflict resolution with cancellation

```typescript
// Source:
// - https://github.com/SBoudrias/Inquirer.js
import { confirm, select } from "@inquirer/prompts";

export async function chooseConflictAction(conflict: ConflictRecord) {
  try {
    const action = await select({
      message: `Conflict: ${conflict.kind} on ${conflict.key}`,
      choices: [
        { name: "Skip", value: "skip" },
        { name: "Rename", value: "rename" },
        { name: "Override", value: "override" },
      ],
    });

    if (action === "override") {
      const approved = await confirm({
        message: "This may shadow an existing source. Continue?",
        default: false,
      });

      if (!approved) {
        return { action: "skip" as const };
      }
    }

    return { action };
  } catch (error) {
    // ctrl+c rejects the prompt promise; treat it as an aborted decision.
    return { action: "skip" as const, aborted: true };
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| GitHub branch/tag 直接作为导入锚点 | commit-pinned archive snapshot | GitHub 当前文档已明确推荐 commit ID 用于可重复内容快照 | 导入结果可重复，便于 lockfile 和 provenance。 |
| recursive Contents API 全仓扫描 | archive-first + targeted Contents API | 当前 GitHub Contents API 文档明确了目录和大文件限制 | 更少请求、更稳、更适合 ECC 这类大仓库。 |
| `inquirer.prompt()` 单体 API 习惯 | `@inquirer/prompts` 模块化 prompt API | 官方 README 指出 Inquirer 已完成重写并迁移到新的 modular API | 依赖更轻，命令更易拆分和测试。 |

**Deprecated/outdated:**
- 缓存 GitHub `download_url` 作为长期下载入口：GitHub 官方说明该 URL 会过期，只适合一次性下载。
- 只靠目录命名推断 artifact 类型：对 ECC 这类多表面仓库，已有 manifest 必须优先使用。

## Open Questions

1. **Phase 2 是否需要支持 private GitHub 仓库？**
   - What we know: GitHub Contents/archive endpoints 支持认证与 public repo anonymous read；当前验证样本 `everything-claude-code` 是 public。
   - What's unclear: `v1` 是否要在本阶段就引入 token 读取、速率限制重试和 private repo UX。
   - Recommendation: 规划时把认证头抽成 provider option，并通过环境变量读取，但实现主路径只要求 public repo 先跑通。

2. **二进制与超大文件在 Phase 2 如何处理？**
   - What we know: GitHub Contents API 对大文件有边界，ECC 仓库存在图片等非核心工件。
   - What's unclear: 是否需要把所有二进制文件都纳入 canonical payload。
   - Recommendation: Phase 2 只规范化文本与配置类工件；二进制文件记录为 `skipped`/`unmapped` diagnostics，不纳入 canonical payload。

3. **第一版 recognizer 覆盖到多深？**
   - What we know: ECC 现有显式 manifest、plugin 清单、规则/技能/命令目录，已经足够支撑高价值识别。
   - What's unclear: 是否要在 Phase 2 内深挖所有脚本和所有平台配置细节。
   - Recommendation: 先识别 manifest、skills、agents、commands、rules、MCP/config surfaces；复杂安装脚本和次级运行时资产保留为 `partial` 诊断，Phase 3 再细化宿主语义。

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | import pipeline、CLI、tests | ✓ | `24.13.0` | — |
| pnpm | install/test/typecheck/lint | ✓ | `10.33.0` | `npm 11.6.2` |
| git | 本地目录元数据与可选 GitHub fallback | ✓ | `2.50.1` | archive API + `fetch` |
| `tar` | archive 解包 fallback | ✓ | `bsdtar 3.5.3` | Node extraction helper |
| `unzip` | zipball 解包 fallback | ✓ | `6.00` | tarball path / Node extraction helper |
| GitHub API (`api.github.com`) | GitHub source provider | ✓ | `HTTP 200` | local import only |
| GitHub Docs (`docs.github.com`) | 官方行为校验 | ✓ | `HTTP 302` | cached local research only |

**Missing dependencies with no fallback:**
- None.

**Missing dependencies with fallback:**
- None.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `Vitest 3.2.4` |
| Config file | `vitest.config.ts` |
| Quick run command | `pnpm test` |
| Full suite command | `pnpm test && pnpm typecheck && pnpm lint` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| IMPT-01 | 从本地目录导入 fixture 并生成统一 `SourceSnapshot` / canonical output | integration | `pnpm vitest run tests/import-pipeline/local-source-provider.test.ts -t "imports local directory"` | ❌ Wave 0 |
| IMPT-02 | 从 GitHub 样本仓库导入并解析到 canonical output | integration | `pnpm vitest run tests/import-pipeline/github-source-provider.test.ts -t "imports ecc github snapshot"` | ❌ Wave 0 |
| IMPT-03 | 导入输出包含 provenance、mapped/partial/unmapped、skipped diagnostics | unit/integration | `pnpm vitest run tests/import-pipeline/diagnostics-report.test.ts -t "emits mapped partial unmapped summary"` | ❌ Wave 0 |
| IMPT-04 | 导入阶段显式暴露 schema 校验错误路径 | unit | `pnpm vitest run tests/import-pipeline/schema-diagnostics.test.ts -t "reports instancePath"` | ❌ Wave 0 |
| CNFL-01 | 检测命名、路径、版本、目标能力冲突 | unit | `pnpm vitest run tests/resolution-engine/conflict-detector.test.ts -t "detects all conflict classes"` | ❌ Wave 0 |
| CNFL-02 | 交互式决策支持 `skip` / `rename` / `override` | unit | `pnpm vitest run tests/resolution-engine/interactive-resolution.test.ts -t "supports skip rename override"` | ❌ Wave 0 |
| CNFL-04 | 输出最终 effective config 来源说明与决策链路 | unit/integration | `pnpm vitest run tests/resolution-engine/effective-config-provenance.test.ts -t "explains selected source"` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `pnpm test`
- **Per wave merge:** `pnpm test && pnpm typecheck`
- **Phase gate:** `pnpm test && pnpm typecheck && pnpm lint`

### Wave 0 Gaps

- [ ] `tests/import-pipeline/local-source-provider.test.ts` — 覆盖 IMPT-01
- [ ] `tests/import-pipeline/github-source-provider.test.ts` — 覆盖 IMPT-02
- [ ] `tests/import-pipeline/diagnostics-report.test.ts` — 覆盖 IMPT-03
- [ ] `tests/import-pipeline/schema-diagnostics.test.ts` — 覆盖 IMPT-04
- [ ] `tests/resolution-engine/conflict-detector.test.ts` — 覆盖 CNFL-01
- [ ] `tests/resolution-engine/interactive-resolution.test.ts` — 覆盖 CNFL-02
- [ ] `tests/resolution-engine/effective-config-provenance.test.ts` — 覆盖 CNFL-04
- [ ] `tests/fixtures/external/ecc/` 或等价 fixture builder — 固定 ECC 样本快照和本地目录样本
- [ ] prompt 抽象层测试夹具 — 允许在无真实 TTY 的情况下验证决策流程

## Sources

### Primary (HIGH confidence)

- Context7 `/websites/ajv_js` - 核验 Ajv `allErrors`、draft 2020-12、`instancePath`/`schemaPath` 错误对象能力
- GitHub Docs REST Contents API - https://docs.github.com/en/rest/repos/contents
  - 核验 Contents API 目录上限、`download_url` 时效、大文件边界、README/contents/archive 接口
- GitHub Docs source archives - https://docs.github.com/repositories/working-with-files/using-files/downloading-source-code-archives
  - 核验 branch/tag/commit archive 语义与 commit-pinned reproducibility 建议
- Inquirer.js official README - https://github.com/SBoudrias/Inquirer.js
  - 核验 `@inquirer/prompts` 模块化 API、`AbortSignal`、`ctrl+c` 取消行为
- npm registry metadata
  - `ajv`, `@oclif/core`, `@inquirer/prompts`, `semver`, `jsonc-parser`, `@iarna/toml` 当前版本与最近修改时间
- `everything-claude-code` official repository
  - https://github.com/affaan-m/everything-claude-code
  - 核验 root surface、`package.json`、`.claude-plugin/plugin.json`、`.codex/config.toml`、`manifests/install-*.json`、`scripts/sync-ecc-to-codex.sh`

### Secondary (MEDIUM confidence)

- `.planning/research/ARCHITECTURE.md`、`.planning/research/SUMMARY.md`
  - 用于对齐本项目既有的 `ingest/normalize`、central resolution engine 和 diagnostics 分层结论
- `.planning/phases/01-capability-model-and-scope-baseline/01-RESEARCH.md`
  - 用于承接 Phase 1 已锁定的 strict lockfile、scope precedence 与 support/risk 分离

### Tertiary (LOW confidence)

- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - 版本和行为均由官方 docs / npm registry 直接验证。
- Architecture: MEDIUM - 核心分层有充分证据，但 alias-based rename ledger 与 recognizer 粒度仍含工程判断。
- Pitfalls: HIGH - 主要由 GitHub docs 边界、ECC 样本仓库形态和现有 contract 约束共同支撑。

**Research date:** 2026-04-17
**Valid until:** 2026-05-01
