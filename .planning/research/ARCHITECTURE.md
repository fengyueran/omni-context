# 架构研究

**领域：** 跨 AI 编码工具统一工作流管理系统（Codex CLI / Cursor / 预留 Claude Code）
**研究日期：** 2026-04-14
**置信度：** MEDIUM

## 标准架构

### 系统总览

```text
┌────────────────────────────────────────────────────────────────────┐
│                         Source / Import Layer                      │
├────────────────────────────────────────────────────────────────────┤
│  本地模块库  Git 仓库  Marketplace/Registry  现有工具配置  模板源   │
│      │         │              │                 │          │       │
└──────┴─────────┴──────────────┴─────────────────┴──────────┴───────┘
                                │
                                ▼
┌────────────────────────────────────────────────────────────────────┐
│                    Ingestion + Normalization Layer                 │
├────────────────────────────────────────────────────────────────────┤
│  Source Adapters  →  Parsers  →  Canonical Model / Graph          │
│                         │                    │                      │
│                         └──── provenance ────┘                      │
└────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌────────────────────────────────────────────────────────────────────┐
│                     Resolution + Policy Layer                      │
├────────────────────────────────────────────────────────────────────┤
│  Scope Merge  Feature Capability Check  Conflict Resolver          │
│  Secret Overlay  Name/Path Canonicalization  Target Selection      │
└────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌────────────────────────────────────────────────────────────────────┐
│                    Target Adapter + Render Layer                   │
├────────────────────────────────────────────────────────────────────┤
│  Codex Adapter   Cursor Adapter   Claude Adapter   Future Adapters │
│       │               │                │                 │         │
│       └──── render plans / generated files / install actions ─────┘
└────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌────────────────────────────────────────────────────────────────────┐
│                     Install / Sync / Observe Layer                 │
├────────────────────────────────────────────────────────────────────┤
│  Atomic Writer  CLI Bridge  Symlink/Copy Manager  Drift Detector   │
│  Lockfile/State Store  Rollback  Diagnostics  Preview / Diff       │
└────────────────────────────────────────────────────────────────────┘
```

### 组件职责

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| `source-registry` | 记录外部模块源、本地模块源、版本与来源策略 | 本地 manifest + lockfile |
| `ingestors` | 从 Git、本地目录、marketplace、现有工具目录读取原始模块 | provider 接口 + parser |
| `canonical-model` | 保存统一 artifact 模型，不依赖任何单一工具格式 | TypeScript domain types + schema validation |
| `resolution-engine` | 处理 scope、优先级、冲突、能力降级、secret overlay | 纯函数规则引擎 + diagnostics |
| `target-capability-registry` | 声明每个目标工具支持哪些 artifact、字段与安装方式 | adapter metadata + capability matrix |
| `renderers` | 将 resolved graph 渲染成目标工具文件或命令计划 | TOML/JSON/Markdown emitters |
| `sync-engine` | 执行落盘、symlink/copy、CLI 注册、幂等同步与回滚 | plan/apply executor |
| `state-store` | 保存 lock、source checksum、已安装状态、drift 基线 | `.planning` 或项目内 `.omni-context/` |
| `diagnostics` | 输出 dry-run、冲突解释、unsupported feature、修复建议 | structured report + CLI formatter |

## 推荐项目结构

```text
src/
├── app/                         # CLI 命令、use-case 编排
│   ├── commands/
│   ├── services/
│   └── index.ts
├── domain/                      # 统一领域模型与规则
│   ├── artifacts/
│   ├── targets/
│   ├── policies/
│   └── index.ts
├── ingest/                      # 外部输入读取与解析
│   ├── providers/
│   ├── parsers/
│   ├── detectors/
│   └── index.ts
├── normalize/                   # 原始输入 -> canonical model
│   ├── transformers/
│   ├── validators/
│   └── index.ts
├── resolve/                     # 合并、冲突解析、能力检查
│   ├── merge/
│   ├── conflicts/
│   ├── capability/
│   └── index.ts
├── adapters/                    # 目标工具适配器
│   ├── codex/
│   ├── cursor/
│   ├── claude/
│   └── shared/
├── render/                      # 输出计划与文件渲染
│   ├── emitters/
│   ├── templates/
│   └── index.ts
├── sync/                        # apply、rollback、drift、atomic write
│   ├── planner/
│   ├── executors/
│   ├── filesystem/
│   └── index.ts
├── state/                       # lockfile、cache、provenance、snapshots
│   ├── repositories/
│   ├── models/
│   └── index.ts
├── security/                    # secret split、env interpolation、redaction
│   ├── secrets/
│   ├── scanners/
│   └── index.ts
└── shared/                      # schema、logging、errors、utils
```

### 结构理由

- **`domain/`：** 先把“统一层到底管理什么”定义清楚，避免直接拿 `.codex/` 或 `.cursor/` 当内部真相。
- **`ingest/` + `normalize/`：** 导入与标准化必须分开。导入负责“读到”，标准化负责“变成内部统一结构”。
- **`resolve/`：** 冲突、优先级、能力降级必须集中，不能散落在各个 adapter 里。
- **`adapters/`：** 每个目标工具只关心“已解析好的 canonical graph 怎么落到目标格式”。
- **`sync/`：** render 和 apply 分离，先生成 plan/diff，再执行写入或 CLI 注册。
- **`state/`：** 统一层不是一次性脚本，必须有 drift detection、回滚点、source provenance。
- **`security/`：** secret split 从第一天单独成层，否则后面很难补。

## 架构模式

### 模式 1：Canonical Graph First

**What:** 所有外部模块和内部定义都先进入统一 canonical graph，再做 target-specific generation。  
**When to use:** 只要同一份能力要投射到两个以上工具，就应坚持。  
**Trade-offs:** 前期建模成本更高，但能避免“每新增一个目标工具就重写一次导入与冲突逻辑”。

**Example:**
```typescript
export type ArtifactKind =
  | "instruction"
  | "rule"
  | "skill"
  | "agent"
  | "command"
  | "hook"
  | "mcp-server"
  | "plugin";

export interface CanonicalArtifact {
  id: string;
  kind: ArtifactKind;
  sourceId: string;
  scope: "global" | "project" | "local" | "plugin";
  targets?: string[];
  payload: Record<string, unknown>;
  metadata: {
    version?: string;
    provenance: string;
    tags?: string[];
  };
}
```

### 模式 2：Capability-Driven Adapters

**What:** adapter 不做业务决策，只声明目标工具支持什么，并把 resolved artifact 渲染成目标输出。  
**When to use:** 当不同工具对 artifact 支持不对等，例如 Cursor 有 plugin manifest，Codex 没有同等 marketplace plugin 包装。  
**Trade-offs:** 需要维护 capability matrix，但换来更稳定的扩展边界。

**Example:**
```typescript
export interface TargetAdapter {
  target: "codex" | "cursor" | "claude";
  supports(kind: ArtifactKind): boolean;
  render(input: ResolvedTargetBundle): RenderPlan;
  install?(plan: RenderPlan): Promise<void>;
}
```

### 模式 3：Plan Then Apply

**What:** 所有同步先生成 install/sync plan，再选择 `apply`。  
**When to use:** 涉及多文件写入、symlink/copy、调用外部 CLI、修改用户环境时必须用。  
**Trade-offs:** 比“直接写文件”更慢一点，但可以做 dry-run、diff、回滚和 CI 校验。

## 数据流

### 请求流

```text
[导入/同步请求]
    ↓
[Source Registry]
    ↓
[Ingestors]
    ↓
[Normalizers]
    ↓
[Canonical Graph]
    ↓
[Resolution Engine]
    ↓
[Target Adapters]
    ↓
[Render Plans]
    ↓
[Install / Sync Executor]
    ↓
[State Store + Drift Snapshot]
```

### 状态管理

```text
[source manifests + local overrides + env]
                 ↓
          [canonical graph]
                 ↓
        [resolved target bundle]
                 ↓
   [render plan + diagnostics + snapshots]
                 ↓
         [materialized tool outputs]
```

### 关键数据流

1. **Source ingestion → normalization：**  
   从 Git 仓库、本地目录、marketplace、已有 `.codex/` / `.cursor/` / `.claude/` 结构读取原始文件，转换成统一 artifact。这里要保留 provenance、原始路径、版本和 source checksum。

2. **Normalization → resolution：**  
   canonical graph 进入中央解析层，按 scope、source 优先级、target filter、required env、命名冲突规则做合并。  
   这里才是冲突解决的唯一归口。

3. **Resolution → render/generate：**  
   对每个目标工具生成“该工具真正能消费的 bundle”。未支持字段在这里标成 warning，但不在这里决定优先级。

4. **Render/generate → install/sync：**  
   先输出文件变更、symlink/copy 动作、CLI 命令、用户确认点，再统一 apply。  
   对 Cursor/Claude 这类既能写文件、又可能需要 CLI enable/install 的工具，应把“文件落盘”和“工具内注册”拆成两个 install step。

5. **Install/sync → state/drift：**  
   保存 render fingerprint、已应用结果、目标路径、上次来源版本。下次同步先 diff，而不是盲写。

### 外部模块在目标输出前应如何标准化

外部模块必须走完整的统一化管线，不能直接转抄到目标工具目录：

```text
Raw External Module
    ↓ detect source type
Source Parser
    ↓
Raw Artifact Set
    ↓ validate schema / file layout
Normalizer
    ↓
Canonical Artifact Graph
    ↓ enrich metadata / provenance / semantic tags
Resolution Engine
    ↓ apply precedence / target filters / policy transforms
Resolved Target Bundle
    ↓
Tool-specific Renderer
```

建议统一后的最小语义单位：

- **artifact kind：** `instruction` / `rule` / `skill` / `agent` / `command` / `hook` / `mcp-server` / `plugin`
- **scope：** `global` / `project` / `local` / `plugin`
- **source：** 来源仓库、版本、commit、校验和
- **targets：** 可投射的工具集合
- **capability flags：** 是否需要 CLI 安装、是否可 symlink、是否需要 secrets、是否必须 namespaced
- **provenance：** 原始文件路径、变换链、生成目标

## 建议构建顺序

### 建议阶段顺序

1. **Canonical model + schema validation**
   - 先定义 artifact、scope、source、target、diagnostics、render plan。
   - 这是整个系统的地基，不先做，后面所有 adapter 都会反过来污染内部抽象。

2. **Source registry + local/project overlays**
   - 做 `.omni-context` 或等价 central manifest。
   - 分离 commit-safe 配置与 gitignored secret/local override。

3. **Importers + normalizers**
   - 优先支持本地目录、Git 仓库、现有项目内目录。
   - 先别做复杂 marketplace；先把“导入后变成 canonical artifact”打通。

4. **Resolution engine + diagnostics**
   - 先实现 precedence、命名冲突、target filter、unsupported feature warning。
   - 没有这层就不应该开始 adapter 输出。

5. **Codex + Cursor adapters**
   - v1 目标工具优先级就是这两个。
   - 只做 render + dry-run diff，不急着做复杂安装体验。

6. **Install/sync executor**
   - atomic write、symlink/copy fallback、drift check、rollback snapshot。
   - 到这一步才适合做“一键 sync”。

7. **Claude adapter seam**
   - 即使 v1 不完整支持 Claude，也要先把 capability interface 和 path mapping 预留出来。
   - 不建议等到后面再回头改 canonical model。

8. **Plugin / marketplace packaging**
   - 在核心 sync 足够稳定后再做。
   - 这是分发层，不应反向定义内部架构。

### 为什么是这个顺序

- 官方文档显示三家工具都在向“instructions + skills + MCP + agent/plugin”分层靠拢，但目录、格式、安装方式不同；所以最先做的应是**统一语义层**，不是 UI，也不是 marketplace。
- OpenAI Codex、Cursor、Claude Code 都已有 project/user/local 等多层配置与自动发现机制；因此统一层必须先搞清楚**scope 与 precedence**，否则一开始就会产生不可解释的覆盖行为。
- Cursor 与 Claude 已经有正式 plugin/package 结构，而 Codex 更偏配置层与 skill/plugin 组合；因此 **adapter/render 需要晚于 resolution**，否则会把某一个工具的插件结构误当成系统内核。

## 冲突解决

### 冲突解析应该放在哪里

**必须放在中央 `resolution-engine`，不能放在 adapter 内。**

原因：

- 冲突是**语义问题**，不是格式问题。
- 同一冲突可能影响多个目标工具，若分散到 adapter，会出现每个目标给出不同答案。
- 只有中央层同时知道 source provenance、scope、policy、target selection、user intent。

### 建议处理的冲突类型

| Conflict Type | 例子 | Owner |
|---------------|------|-------|
| 名称冲突 | 两个 skill 都叫 `deploy` | `resolution-engine` |
| 路径冲突 | 两个 artifact 都要写同一目标文件 | `resolution-engine` |
| 目标能力冲突 | 源模块带 hooks，但目标工具不支持或支持方式不同 | `resolution-engine` 先降级，adapter 只报告具体落盘方式 |
| scope 冲突 | project 配置与 local override 冲突 | `resolution-engine` |
| secret 冲突 | source 中存在明文 token 与 env placeholder | `security` + `resolution-engine` |
| 安装动作冲突 | 同一 MCP server 既需写文件又需 CLI enable | `sync planner` |

### 推荐策略

- **默认策略：** `managed/local > project > imported/plugin > base`
- **命名冲突：** 默认拒绝并要求显式 rename 或 namespace，不要静默覆盖
- **能力缺失：** 允许降级，但必须产生 diagnostics
- **secret 注入：** 只允许通过 env / local overrides；共享 manifest 不接受明文 secret
- **交互式决策：** v1 仅在 apply 前询问一次，不在 adapter 内多处弹交互

## 集成点

### 外部服务

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Git 仓库 | `source-provider: git`，解析 tag/commit/子目录 | 用于导入外部技能包、模板仓库 |
| 本地目录 | `source-provider: fs` | 最适合个人工作流与本地试验 |
| Marketplace/Registry | `source-provider: registry` | 放在 v1 后期；先以 Git/source manifest 为主 |
| 目标工具 CLI | `installer bridge` | Codex/Claude/Cursor 各自是否需要 CLI enable/install 由 adapter 声明 |
| 目标工具配置文件 | `renderer + atomic writer` | `.codex/config.toml`、`.cursor/mcp.json`、`.claude/settings.json` / `.mcp.json` 等 |

### 内部边界

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `ingest ↔ normalize` | typed raw artifacts | ingest 不做 policy 决策 |
| `normalize ↔ resolve` | canonical graph | resolve 只接收统一结构 |
| `resolve ↔ adapters` | resolved target bundle | adapter 不回写 resolution 结果 |
| `render ↔ sync` | render plan | sync 只执行计划，不再做语义判断 |
| `security ↔ all` | placeholder/env/secret refs | 统一做 redaction 和注入 |
| `state ↔ app` | repositories / snapshots | 供 drift、rollback、doctor 使用 |

### 工具侧集成说明

| Tool | Confirmed Integration Surface | Architectural Implication |
|------|-------------------------------|---------------------------|
| Codex | `AGENTS.md` 分层发现、`config.toml`、project `.codex/config.toml`、MCP、skills/plugin 组合 | 适合文件生成优先，CLI 辅助 |
| Cursor | `.cursor/rules/`、`AGENTS.md`、`.cursor/mcp.json`、skills、plugin manifest、extension API | 最适合作为 plugin packaging 的首个强适配目标 |
| Claude Code | `.claude/settings.json`、`.mcp.json`、`CLAUDE.md`、skills、subagents、hooks、plugins/marketplaces | 未来接入时需要比 Codex/Cursor 更强的 lifecycle/hook 适配 |

## 从第一天就要保留的扩展性

下列部分必须从第一天就做成可扩展接口，否则后面基本一定返工：

1. **Artifact kind registry**
   - 以后一定会新增 `output-style`、`monitor`、`lsp-server`、`template` 这类类型。

2. **Target capability matrix**
   - 不能用 `if (target === "cursor")` 到处散写。

3. **Source provider interface**
   - 至少预留 `fs`、`git`、`registry` 三类。

4. **Conflict policy hooks**
   - v1 默认交互式选择，但后面可能要支持 CI fail-fast、team policy、auto-merge。

5. **Install transport abstraction**
   - 目标输出不一定都是“写文件”；有的要 CLI、有的要 extension API、有的要 marketplace 安装。

6. **State backend**
   - 先做本地文件即可，但接口上不要假设永远只有单机单仓库。

## 扩展规模考虑

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 个人单仓库 | 单进程 CLI + 本地文件 state 即可，重点做可解释的 dry-run |
| 多仓库 / 小团队 | 增加 source pinning、lockfile、`sync --check`、CI drift 检查 |
| 团队级分发 | 增加 marketplace/import policy、secret policy、central diagnostics、可能的 registry cache |

### 扩展优先级

1. **First bottleneck:** 不是性能，而是**规则不可解释**。先优化 diagnostics 与 diff，可比优化并发更重要。
2. **Second bottleneck:** 不是存储，而是**适配矩阵膨胀**。新目标工具上线时，必须只新增 adapter，不重写 core。

## 反模式

### 反模式 1：用某个目标工具格式当内部真相

**What people do:** 直接把 `.codex/config.toml` 或 `.cursor/mcp.json` 当中心配置。  
**Why it's wrong:** 会把单一工具的目录、字段、能力限制扩散到整个系统，Claude 或未来工具一进来就要返工。  
**Do this instead:** 内部只存 canonical model，所有目标格式都是 render 结果。

### 反模式 2：在 adapter 里解决冲突

**What people do:** Cursor adapter 自己 rename，Codex adapter 自己覆盖。  
**Why it's wrong:** 同一 source 在不同目标产生不同语义，用户无法理解系统到底采用了哪套规则。  
**Do this instead:** 冲突统一进 `resolution-engine`，adapter 只输出格式化结果和 unsupported diagnostics。

### 反模式 3：导入即落盘

**What people do:** 从外部仓库拉下 skill 后直接复制到 `.cursor/skills` 或 `.claude/skills`。  
**Why it's wrong:** 没有 provenance、没有 policy、没有冲突检查、没有 rollback。  
**Do this instead:** 先 ingest -> normalize -> resolve -> render -> apply。

### 反模式 4：把 secret 放进共享 manifest

**What people do:** 直接把 token/header 写进项目可提交配置。  
**Why it's wrong:** 安全风险高，也让团队同步与个人环境耦合。  
**Do this instead:** 共享层只放 placeholder；真实值放 local override 或环境变量。

## 资料来源

- OpenAI Codex Customization: https://developers.openai.com/codex/concepts/customization/
- OpenAI Codex MCP: https://developers.openai.com/codex/mcp
- OpenAI Codex AGENTS.md: https://developers.openai.com/codex/guides/agents-md
- Cursor Rules: https://cursor.com/docs/rules
- Cursor Agent Skills: https://cursor.com/docs/skills
- Cursor MCP: https://cursor.com/docs/mcp
- Cursor Plugins: https://cursor.com/docs/plugins.md
- Cursor Plugins Reference: https://cursor.com/docs/reference/plugins
- Claude Code Settings: https://docs.anthropic.com/en/docs/claude-code/settings
- Claude Code MCP: https://docs.anthropic.com/en/docs/claude-code/mcp
- Claude Code Hooks Guide: https://docs.anthropic.com/en/docs/claude-code/hooks-guide
- Claude Code Subagents: https://docs.anthropic.com/en/docs/claude-code/subagents
- Claude Code Skills: https://docs.anthropic.com/en/docs/claude-code/slash-commands
- Claude Code Plugins: https://docs.anthropic.com/en/docs/claude-code/plugins
- Claude Code Plugins Reference: https://docs.anthropic.com/en/docs/claude-code/plugins-reference
- `amtiYo/agents` README: https://github.com/amtiYo/agents
- `runkids/skillshare` README: https://github.com/runkids/skillshare
- `AgiFlow/aicode-toolkit` README: https://github.com/AgiFlow/aicode-toolkit

---
*架构研究对象：跨工具 AI 编码工作流统一管理系统*
*研究日期：2026-04-14*
