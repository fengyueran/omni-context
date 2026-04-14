# Pitfalls Research

**Domain:** 跨 AI 编码工具统一管理系统（聚合 ECC、GSD、oh-my-codex 等生态）
**Researched:** 2026-04-14
**Confidence:** HIGH

## Critical Pitfalls

### Pitfall 1: 把“统一入口”做成“伪统一抽象”

**What goes wrong:**
系统试图把 hooks、skills、agents、commands、rules、MCP、planning、runtime state 全部压成一个“通用模块”模型，结果抽象层比底层工具更脆。表面上看是统一了，实际上把不同工具的能力差异藏起来了，最后同步出来的是半残配置。

**Why it happens:**
这些生态不是同构的。Codex 的 hooks 仍在快速演化；Claude Code 的 hooks、MCP scope、plugin merge 语义更成熟；GSD 本质上是 `.planning/` 驱动的项目治理系统；OMX 则把 `.omx/`、`.codex/hooks.json`、tmux/runtime fallback 当成核心运行时。它们不是同一种“插件包”。

**How to avoid:**
- 先定义“能力注册表”，不要先定义“统一模块类型”。
- 每个能力必须标注：`canonical-intent`、`tool-support-level`、`native-surface`、`fallback-surface`、`state-owner`、`shareable-scope`。
- 适配层输出时必须显式区分：`native`、`translated`、`degraded`、`unsupported`。
- roadmap 第一阶段先做 capability matrix，不要先做 installer UI。

**Warning signs:**
- 设计文档里频繁出现“所有工具都映射为同一种 command/hook/rule”。
- 同一个功能在一个工具里是原生能力，在另一个工具里其实靠 prompt 或 runtime fallback 模拟，但 UI 里都显示“已支持”。
- 适配器代码大量 `if tool === ...` 特判，核心模型却仍宣称“统一”。

**Phase to address:**
Phase 1: 能力模型与支持矩阵

---

### Pitfall 2: 不定义目录所有权，最终互相踩目录

**What goes wrong:**
不同生态都假设自己拥有某些目录或文件，统一系统如果不声明 ownership，就会出现覆盖、重复生成、孤儿文件和回滚失败。最典型的是 `.planning/`、`.omx/`、`.codex/`、`~/.codex/AGENTS.md`、`.codex/hooks.json`、`.mcp.json`、`.claude/settings.json`。

**Why it happens:**
GSD 把 `.planning/` 当作核心执行状态；OMX 把 `.omx/` 和 `.codex/hooks.json` 当运行时真相；ECC 的 sync 脚本会修改 `~/.codex/config.toml`、`~/.codex/AGENTS.md`、prompts、git hooks。三者都不是“只读资产包”。

**How to avoid:**
- 建立 ownership manifest，声明每个路径的 owner、merge policy、是否可提交、是否可删除、是否可回滚。
- 区分三类路径：`authoritative-state`、`generated-artifact`、`user-owned-overlay`。
- 对共享文件只允许“带 marker 的局部托管”或 AST/TOML 级 merge，禁止整文件覆盖。
- 所有安装器和同步器都必须输出“本次将写入哪些路径，由谁拥有”。

**Warning signs:**
- 两个生态都声称“setup 会帮你生成/刷新同一个文件”。
- uninstall 无法准确说明会删什么。
- git diff 里出现大量用户未预期的配置文件改动。
- 生成文件既被用户手改，又被同步器重新覆盖。

**Phase to address:**
Phase 1: 目录所有权与状态边界

---

### Pitfall 3: 忽略配置层级与 trust gate，导致“明明配置了却不生效”

**What goes wrong:**
统一系统把配置视为平铺 key-value，同步后用户看到文件写进去了，但工具实际读取的是别的层级，或者项目未被信任，导致 project config、project MCP、repo-local hooks 根本没生效。结果用户会误以为“统一管理器把我的环境搞坏了”。

**Why it happens:**
Codex 有明确 precedence：CLI/profile/project/user/system/built-in，且 project `.codex/config.toml` 只在 trusted project 生效。Claude Code 同时有 user/project/local/plugin/managed settings，还有 local/project/user/plugin-provided MCP scope。不同系统的“local”含义甚至都不一样。

**How to avoid:**
- 提供 `effective-config` 命令，逐项解释值来自哪一层、为什么覆盖。
- 在 install/sync 前检测 project trust 状态，并告诉用户哪些 project-scoped 配置会被忽略。
- 对 MCP、hooks、instructions 分别做 provenance view，不能只做一个总配置视图。
- 冲突解决器必须能指出 shadowing：哪条配置被谁盖住、是否 stale。

**Warning signs:**
- 用户反馈“文件写进去了，但工具行为没变”。
- 项目和全局配置同时存在，系统却看不到“谁赢了”。
- 某个项目移走后，旧路径仍在用户全局配置里保留 project override。

**Phase to address:**
Phase 2: 配置解析器、诊断器与冲突解释

---

### Pitfall 4: 命名冲突只靠“人类约定”，没有 canonical ID

**What goes wrong:**
MCP server、skills、commands、agents、instructions fallback names 发生重名、别名漂移或 canonicalization 不一致，结果出现重复安装、旧名称残留、错误覆盖、或者同名不同义。

**Why it happens:**
官方和社区都在演化命名。ECC 已经显式处理过 `context7-mcp` 到 `context7` 的 canonical section 迁移；Codex 的 instructions 还有 fallback filenames；Claude Code 的 server/prompt names 会做 normalization；社区技能经常用相同的人类可读名称但不同语义。

**How to avoid:**
- 内部使用稳定 ID，不用展示名做主键。
- 每个模块保留：`stable-id`、`display-name`、`aliases[]`、`source-ecosystem`、`version`。
- 引入 collision lint：同 scope 下禁止 display name 冲突；跨 scope 允许别名，但必须显式映射。
- 对迁移过的名称建立 alias table，并给出 one-time upgrade plan。

**Warning signs:**
- 同一个 MCP/skill 在不同生态里名字几乎一样但路径或 schema 不同。
- 升级后出现重复条目，或工具列表里同时出现旧名和新名。
- 用户需要手动删历史命名才能恢复正常。

**Phase to address:**
Phase 1: Canonical ID 与命名空间设计

---

### Pitfall 5: 适配器泄漏，导致上游实现细节污染统一层

**What goes wrong:**
统一层开始依赖某个工具的具体运行时假设，例如 tmux、Bash-only hook、某个特定 JSON 结构、某个 CLI 的 install path、某种 prompt/skill frontmatter。短期开发很快，长期会把统一层绑死在单个生态上。

**Why it happens:**
OMX 对 tmux/runtime fallback、native hook wrapper、`.omx/` 状态机有强依赖；ECC 有自己的 AGENTS merge、prompt generation、global git hooks；GSD 强依赖 phase/workflow 文档与 `.planning/config.json`。如果统一层直接调用这些内部实现而不是调用“意图级契约”，适配器就会反向定义你的产品边界。

**How to avoid:**
- 统一层只依赖 capability contract，不直接依赖某个生态的内部目录结构和 runtime daemon。
- 每个适配器必须输出 machine-readable manifest，描述它生成了什么、依赖什么、退化到什么。
- 把 “tmux required”、“Bash-only”、“project-root only”、“global-only” 这种约束升格为 schema 字段。
- 禁止在 core 中直接读取某生态私有 state file，除非通过 adapter API。

**Warning signs:**
- core 层 import/解析某个生态的私有 JSON/Markdown 文件。
- 一个适配器坏了，core 逻辑也要跟着改。
- 为支持新工具时，大量复制已有适配器并改字符串。

**Phase to address:**
Phase 2: Adapter contract 与边界测试

---

### Pitfall 6: 把安装/同步做成“黑盒修改器”，伤害用户信任

**What goes wrong:**
安装器直接改用户全局配置、git hooks、prompt 目录、MCP 配置、AGENTS 文件，却不给 diff、scope 选择、回滚计划和 ownership 说明。用户一旦遇到异常，会默认认为系统“不透明且不安全”，后续不再信任自动同步。

**Why it happens:**
ECC 和 OMX 都已经涉及全局或半全局修改：ECC sync 会备份并合并 `~/.codex/config.toml`、`~/.codex/AGENTS.md`、prompts、git hooks；OMX setup 会接管 `.codex/hooks.json` 的部分条目。统一管理器如果继续叠加自动修改，却没有 transaction 模型，信任成本会直线上升。

**How to avoid:**
- 默认 `dry-run`，先展示变更计划，再申请执行。
- 每次安装/同步都生成 transaction log、backup pointer、rollback command。
- 区分 home scope、repo scope、project-private scope，默认先从 repo scope 开始。
- 所有 secrets 一律只允许 env/file reference，禁止写入托管 JSON/TOML。

**Warning signs:**
- 用户看不到这次操作会改哪些文件。
- uninstall 不能恢复 install 前状态。
- 同步器需要用户“先相信它不会乱改”。
- 首次安装后用户的其他项目也被影响。

**Phase to address:**
Phase 3: 事务化安装器、回滚与信任 UX

---

### Pitfall 7: 不做 drift management，最终生成物和上游版本双双漂移

**What goes wrong:**
今天生成出来的适配文件在当前版本可用，但上游生态更新命名、schema、hooks 事件、feature flag、插件结构后，统一系统仍继续产出旧格式。更糟的是，用户可能手改过生成物，导致“无法自动升级也无法放心覆盖”。

**Why it happens:**
这个领域变化极快。Codex hooks 仍在 active development，近期 changelog 还在持续加 hook 能力；OMX 专门维护 native/fallback mapping 文档；ECC 的跨工具适配和 config merge 也在持续演进。没有 drift detection，几周就会失真。

**How to avoid:**
- 每个生成物嵌入 provenance：source ecosystem、source version、generator version、generated-at、manual-edit policy。
- 建立 compatibility CI：针对支持矩阵里的每种 tool/version 跑 smoke tests。
- 区分 `regenerate-safe` 和 `manual-overlay` 文件，禁止用户直接改 generated 区域。
- 对上游 breaking changes 建版本门禁，不满足条件就拒绝安装。

**Warning signs:**
- 升级后文档说支持，实际生成出来的字段已弃用。
- 统一系统无法回答“这个文件是根据哪个版本生成的”。
- 修一次兼容性 bug 要手改多个生成模板。

**Phase to address:**
Phase 4: 版本锁定、兼容性测试与 drift 检测

---

### Pitfall 8: 指令链无限叠加，最后被截断、互相覆盖或人格冲突

**What goes wrong:**
统一系统把多个生态的 AGENTS、rules、skills 说明、workflow instructions 全都塞进同一条指令链，结果不是更强，而是更混乱。不同层的语气、优先级、禁令冲突，甚至被 size cap 截断，最后模型只遵守一部分。

**Why it happens:**
Codex 会按 root-to-cwd 合并 AGENTS，且默认有 `project_doc_max_bytes` 限制；更近目录会覆盖更远目录。ECC 还会合并自己的全局 AGENTS block。统一系统如果继续“多生态全文拼接”，会很快超预算，而且来源不透明。

**How to avoid:**
- 把 instructions 当“可编译资产”，不是文本拼接。
- 先分层：global-user、repo-policy、tool-adapter、phase-local。
- 编译时做去重、优先级排序、冲突 lint、长度预算检查。
- 提供 `explain-instructions`，让用户看到最终注入顺序和被裁剪内容。

**Warning signs:**
- 同一个规则在多个文件里重复出现。
- 用户说“今天它像 GSD，明天又像 ECC”。
- 工具能列出很多 instructions source，但无法说明哪条最终生效。

**Phase to address:**
Phase 2: Instruction compiler 与冲突审计

---

### Pitfall 9: 把实验性 hooks/事件当稳定基础设施

**What goes wrong:**
统一系统把 hooks、tool interception、subagent metadata、file-write auditing 当成跨工具协作的基础设施，但其中某些工具的 hook 能力仍不完整或仍有 bug。最终表面上支持“统一编排”，实际关键事件根本没有覆盖到。

**Why it happens:**
Codex 官方文档明确标注 hooks 是 experimental/active development；官方 issues 还显示 repo-local hook config、ApplyPatch hook coverage、subagent hook metadata 都在补齐中。OMX 文档也明确区分 native、native-partial、runtime-fallback、not-supported-yet。

**How to avoid:**
- 任何跨工具协调能力都必须标注 proof level：`native-proven`、`native-partial`、`fallback-only`。
- 不要把 file locking、audit、continuation control 建立在单一工具的实验 hook 上。
- 对关键控制面建立最小闭环验证：能否拦截写文件、能否区分 subagent、能否在 interactive session 真触发。
- 某个能力若只在 fallback 上成立，产品上就不能宣称“原生支持”。

**Warning signs:**
- 文档写“hook 已支持”，但验证只覆盖了 Bash 或非交互路径。
- 协调逻辑依赖 Stop/SessionStart，却没有端到端证明。
- 同一个能力在 README 里是 supported，在 mapping doc 里却是 partial/fallback。

**Phase to address:**
Phase 3: 能力验收矩阵与运行时验证

---

### Pitfall 10: 默认全量启用，导致上下文膨胀、性能下降、问题定位困难

**What goes wrong:**
为了体现“统一”，系统默认把所有 skills、MCP、agents、hooks 都装进每个项目。结果是上下文窗口被工具说明吞掉、启动慢、冲突多、问题定位复杂，而且用户不知道是哪个生态引起的。

**Why it happens:**
多生态能力数量非常大，且并非所有项目都需要。ECC 自己就明确提醒 MCP 过多会压缩上下文；Codex 也强调 AGENTS 要保持小而关键。统一管理器如果不做最小化 profile，默认就是过载。

**How to avoid:**
- 安装和同步都必须是 profile-based、project-scoped、opt-in。
- 把“核心最小集”和“扩展能力集”分开，先保证基础工作流可解释、可回滚。
- 为每个项目生成 capability budget：instructions bytes、MCP count、hook count、generated files count。
- doctor 命令必须能回答“哪些能力现在启用、是谁启用的、为什么启用”。

**Warning signs:**
- 第一次初始化就生成大量目录和几十个工具入口。
- 用户需要靠“全局 reset”解决局部问题。
- 调试一个冲突时，必须同时检查多个生态的 runtime。

**Phase to address:**
Phase 3: 最小 profile、选择性安装与 doctor

## Technical Debt Patterns

短期看起来能跑，长期几乎必炸。

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| 直接复制上游生成物，不记录来源版本 | 开发快 | 无法升级、无法解释 drift | 仅限一次性 research prototype |
| 用 display name 当模块主键 | 读起来直观 | 命名冲突、历史别名无法迁移 | Never |
| 把用户手改和系统生成写进同一文件区域 | 省去 merge 设计 | 每次同步都可能破坏手工修改 | Never |
| 先支持“全量安装”再补 selective install | 演示效果强 | 上下文膨胀、故障面失控 | Never |
| 用 README 文本判断功能支持，而不做 runtime proof | 研究快 | 文档与真实行为脱节 | 仅限早期假设，不可进入实现阶段 |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| ECC → Codex | 直接覆盖 `~/.codex/config.toml` 或 `AGENTS.md` | 只做 marker/AST 级 merge，并保留 backup + provenance |
| OMX → Codex hooks | 把 `.codex/hooks.json` 当成完整 native parity | 明确 native / partial / fallback 边界，并逐事件验收 |
| GSD → 项目仓库 | 把 `.planning/` 当成普通文档目录 | 视为 authoritative workflow state，单独 ownership 管理 |
| Claude Code MCP | 只看 `.mcp.json`，忽略 `~/.claude.json` 的 local scope 和 plugin-provided servers | 按 scope 展示有效配置来源，并检查 stale override |
| AGENTS/instructions | 简单拼接多个生态文本 | 编译、去重、排序、预算控制，再生成最终链路 |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| 默认启用过多 MCP | 上下文缩小、回答质量波动、成本升高 | 做 project-scoped 最小集和 capability budget | 3-10 个外部 MCP 后就开始明显恶化 |
| 指令链过长 | 模型忽略后段规则、行为不稳定 | 控制 AGENTS/instructions 字节预算并做裁剪报告 | 到达工具的 prompt size cap 时直接失真 |
| 多 runtime 并行写同一工作树 | 文件被交叉改写、状态漂移 | 引入写锁、单 owner state、事务日志 | 一旦 team/subagent/workflow 并行执行就会暴露 |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| 在托管 JSON/TOML 中写死 token、header、callback secret | 凭证泄漏、难以轮换 | 统一只允许 env var / secret reference |
| 安装器静默接管 global hooks 或 global config | 用户难以审计，误触其他项目 | scope 预览、显式确认、回滚脚本 |
| 把 web-search 或外部 repo 内容直接提升为 trusted instructions | prompt 注入、错误规则持久化 | 外部内容先落到 reviewable staging，不直接入主指令链 |
| 混淆“project-trusted”与“module-trusted” | 未审计配置被执行 | 每个 imported ecosystem 单独标 trust level |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| 用“已安装”掩盖“部分退化支持” | 用户对结果预期错误 | 安装结果要显示 native / translated / degraded / unsupported |
| 冲突解决只给 overwrite/skip | 用户无法理解长期后果 | 给出来源、影响范围、可回滚点和推荐方案 |
| 出问题时只说“请重装” | 信任直接崩塌 | 提供 doctor、effective-config、rollback、orphan cleanup |
| 不说明哪些文件是系统托管 | 用户不敢修改，或改了又被覆盖 | 托管文件内嵌 provenance 和 manual-edit policy |

## "Looks Done But Isn't" Checklist

- [ ] **安装器：** 常缺 `dry-run`、backup、rollback、scope 预览，必须验证这四件事都存在。
- [ ] **配置同步：** 常缺 effective config 视图，必须验证能解释每条值的来源层级。
- [ ] **跨工具 hooks：** 常只验证 README 路径，必须验证 interactive session、file write、subagent 三类事件。
- [ ] **命名迁移：** 常缺 alias/canonical 映射，必须验证旧名称升级后不会重复安装。
- [ ] **指令系统：** 常缺大小预算和冲突报告，必须验证最终注入链可审计。
- [ ] **卸载/回滚：** 常只删部分文件，必须验证 orphan files、marker blocks、generated hooks 都能恢复。

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| 目录所有权冲突 | HIGH | 冻结同步器写入；按 ownership manifest 分类现有文件；把托管区与用户区拆开；迁移后再恢复自动同步 |
| 配置阴影/失效 | MEDIUM | 跑 effective-config 诊断；标出 shadowed entries；清理 stale project override；重新生成最小配置 |
| 命名冲突/重复安装 | MEDIUM | 建 alias map；做一次 canonical migration；对旧名生成 deprecation report |
| 适配器漂移 | HIGH | 锁定 source version；重跑 compatibility tests；按 generator provenance 批量重生成 |
| 黑盒安装导致用户失信 | HIGH | 停止自动修改；改为 preview + confirm；补 rollback；对已有用户提供 repair/doctor 路径 |
| 指令链冲突/截断 | MEDIUM | 输出最终注入链；去重并下沉全局规则；把 phase-local 内容从长期规则中分离 |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 伪统一抽象 | Phase 1: 能力模型与支持矩阵 | 每个能力都能标明 native/translated/degraded/unsupported |
| 目录所有权冲突 | Phase 1: 目录所有权与状态边界 | 每个路径都能回答 owner、merge policy、rollback strategy |
| 配置层级盲区 | Phase 2: 配置解析器与 provenance | 能输出 effective config 和 shadow report |
| 命名冲突 | Phase 1: Canonical ID 与命名空间 | collision lint 对历史别名和新模块都能工作 |
| 适配器泄漏 | Phase 2: Adapter contract | 新增一个工具时无需修改 core 语义模型 |
| 黑盒安装/同步 | Phase 3: 事务化安装器 | install、sync、uninstall 都能 dry-run、rollback、diff preview |
| Drift / 上游演化 | Phase 4: 兼容性测试与 drift 检测 | 每个生成物可追溯来源版本，并有自动 smoke test |
| 指令链冲突/截断 | Phase 2: Instruction compiler | 能展示最终顺序、长度预算、冲突和裁剪报告 |
| 实验 hooks 被当稳定能力 | Phase 3: 运行时验证矩阵 | interactive/file-write/subagent 三类 hook 都有真实证明 |
| 默认全量启用 | Phase 3: 最小 profile 与 doctor | 初始化后只启用最小必需集，doctor 可列出全部启用原因 |

## Sources

- OpenAI Codex Docs: Config basics — https://developers.openai.com/codex/config-basic
- OpenAI Codex Docs: Model Context Protocol — https://developers.openai.com/codex/mcp
- OpenAI Codex Docs: AGENTS.md guide — https://developers.openai.com/codex/guides/agents-md/
- OpenAI Codex Docs: Hooks — https://developers.openai.com/codex/hooks
- OpenAI Codex Changelog — https://developers.openai.com/codex/changelog
- Anthropic Claude Code Docs: Settings — https://docs.anthropic.com/en/docs/claude-code/settings
- Anthropic Claude Code Docs: MCP — https://docs.anthropic.com/en/docs/claude-code/mcp
- Anthropic Claude Code Docs: Hooks guide — https://docs.anthropic.com/en/docs/claude-code/hooks-guide
- Anthropic Claude Code Docs: Hooks reference — https://docs.anthropic.com/en/docs/claude-code/hooks
- anthropics/claude-code issue #27458 — https://github.com/anthropics/claude-code/issues/27458
- openai/codex issue #2628 — https://github.com/openai/codex/issues/2628
- openai/codex issue #16732 — https://github.com/openai/codex/issues/16732
- openai/codex issue #17532 — https://github.com/openai/codex/issues/17532
- everything-claude-code README — https://github.com/affaan-m/everything-claude-code/blob/main/README.md
- everything-claude-code sync script — https://github.com/affaan-m/everything-claude-code/blob/main/scripts/sync-ecc-to-codex.sh
- oh-my-codex README — https://github.com/Yeachan-Heo/oh-my-codex/blob/main/README.md
- oh-my-codex native hook mapping — https://github.com/Yeachan-Heo/oh-my-codex/blob/main/docs/codex-native-hooks.md
- oh-my-codex OpenClaw integration — https://github.com/Yeachan-Heo/oh-my-codex/blob/main/docs/openclaw-integration.md
- GSD local workflow docs:
  - `$HOME/.codex/get-shit-done/workflows/new-project.md`
  - `$HOME/.codex/get-shit-done/workflows/plan-phase.md`
  - `$HOME/.codex/get-shit-done/templates/project.md`

---
*Pitfalls research for: 跨 AI 编码工具统一管理系统*
*Researched: 2026-04-14*
