# Phase 1: 统一模块契约与作用域基线 - Context

**Gathered:** 2026-04-14
**Status:** Ready for planning

<domain>
## Phase Boundary

本阶段只定义 Omni Context 的统一模块契约、lockfile 语义、作用域模型与目标工具启停基线，作为后续导入、冲突解析、适配和安装的单一真相源。

本阶段不实现导入器、不实现 `Codex CLI` / `Cursor` 适配器，也不实现安装/同步生命周期能力。

</domain>

<decisions>
## Implementation Decisions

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

### 首个外部输入源
- **D-13:** `Phase 2` 的首个外部生态输入源固定为 `everything-claude-code`，用它来优先验证 GitHub 导入、规范化、冲突解析和 provenance 模型。
- **D-14:** 规划与实现时不应把 `everything-claude-code` 视为需要重写的竞品，而应把它视为首个 source provider 和首个集成对象。

### the agent's Discretion
- 统一 manifest 的具体字段拆分、命名与 schema 层次结构
- lockfile 的具体序列化格式与 checksum 组织方式
- effective config 的具体呈现形式
- 降级与高风险失败的判定枚举与错误码设计

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### 项目与阶段边界
- `.planning/PROJECT.md` — 产品定位、核心价值、`v1` 范围、关键约束与已锁定产品决策
- `.planning/REQUIREMENTS.md` — Phase 1 对应需求 `MODL-01`、`MODL-03`、`SCOPE-01`、`SCOPE-02` 的正式定义
- `.planning/ROADMAP.md` — Phase 1 的目标、依赖关系和成功标准
- `.planning/STATE.md` — 当前项目状态与阶段上下文

### 研究结论
- `.planning/research/SUMMARY.md` — `v1` 推荐阶段结构、核心架构原则和关键风险摘要
- `.planning/research/ARCHITECTURE.md` — canonical model、中央 resolution engine、ownership 与数据流边界
- `.planning/research/FEATURES.md` — 统一能力清单、作用域控制、冲突处理与状态模型属于 `v1` table stakes
- `.planning/research/PITFALLS.md` — 伪统一抽象、所有权不清、黑盒同步、命名冲突等必须在 Phase 1 前置规避
- `.planning/research/STACK.md` — 推荐技术底座与内部 source-of-truth 方向，用于约束契约与状态层设计

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- 当前仓库尚无业务代码或现成模块实现，本阶段将从零建立领域模型和基础契约。

### Established Patterns
- 当前唯一已建立的是 `.planning/` 驱动的 GSD 规划流，后续实现必须与现有规划文档保持一致。
- 项目约束要求敏感信息不得硬编码，所有配置设计都应预留环境变量或安全 overlay 能力。

### Integration Points
- 后续所有 phase 都会依赖本阶段输出的统一模块契约、作用域规则和 lockfile 基线。
- `Phase 2` 的导入与规范化流程会直接消费本阶段定义的 canonical model 与冲突表达能力。
- `Phase 3` 的 `Codex CLI` / `Cursor` 适配器会直接依赖本阶段定义的支持级别与工件图结构。

</code_context>

<specifics>
## Specific Ideas

- 产品要做成类似 `everything-claude-code` 这类统一管理层，而不是新的 AI 编辑器。
- `v1` 明确先服务个人真实使用场景，优先支持 `Codex CLI` 和 `Cursor`。
- 需要把 `everything-claude-code`、`gsd`、`oh-my-codex` 这类生态能力纳入统一管理视角，但不能直接粗暴拼接。
- `everything-claude-code` 被明确指定为首个外部生态输入源，用于验证导入和规范化链路。
- 模块的用户体验必须保持“安装一个能力”，而不是暴露大量碎片化工件给用户。

</specifics>

<deferred>
## Deferred Ideas

- `Claude Code` 完整适配 — 已明确属于后续阶段，本阶段只保留扩展缝语义
- 自动依赖连线、模块作者 SDK、可移植性报告等增强能力 — 不属于 Phase 1
- 本地 dashboard / Web UI — 明确超出 `v1` 范围

</deferred>

---
*Phase: 01-capability-model-and-scope-baseline*
*Context gathered: 2026-04-14*
