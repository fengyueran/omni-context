# Target Artifact Planning

## 为什么 Phase 3 要增加 planning layer

Phase 1 和 Phase 2 已经把模块、工件、冲突决策和 effective config 固定在 canonical contracts 里，但这些结构还不能直接回答一个关键问题：某个 canonical artifact 到指定宿主后，最终会生成什么、落到哪里、由谁声明 ownership、为什么这样落地。

Phase 3 新增 planning layer，就是把这层“目标工件规划”独立成共享 contract。这样 `Codex CLI` 和 `Cursor` adapter 都只能消费统一输入并产出可检查结果，而不能把宿主文件格式反向塞进核心层。

## planning layer 的共享语义

共享输入 `TargetPlanningInput` 只接受 canonical 解析结果：

- `resolvedGraph`
- `effectiveConfig`
- `supportOutcomes`
- `ownershipClaims`
- `targetFilter`

共享输出 `TargetPlanningReport` 固定描述：

- 每个 `artifact x target` 的 `supportStatus`
- 每个计划结果的 `renderMode`
- 目标路径、工件类型与 `ownershipMode`
- 解释性字段 `reasonCode`、`reason`、`selectedSource`
- 可追踪输入集合 `inputArtifacts`

这保证后续 CLI 的 `generate`、`inspect`、`report` 都围绕同一份 planning report，而不是读取宿主配置后临时拼装。

## `supportStatus` 和 `renderMode` 的区别

`supportStatus` 说明的是“支持质量”：

- `native`
- `translated`
- `degraded`
- `unsupported`

`renderMode` 说明的是“落地方式”：

- `native-passthrough`
- `translated-file`
- `aggregated-overlay`
- `unrenderable`

两者不能混为一谈。一个 artifact 可以是 `translated`，但通过 `translated-file` 落地；也可以是 `unsupported`，同时以 `unrenderable` 明确记录下来，供 support report 和后续 doctor/diff explain 使用。

## `ownershipMode` 为什么复用 `ResolvedLockfile`

Phase 3 不重新发明 ownership 模型，而是直接复用 `ResolvedLockfile` 里的 ownership 语义：

- `authoritative-state`
- `generated-artifact`
- `user-owned-overlay`

这样 planning result 和后续 install/sync/rollback/uninstall 使用的是同一组 ownership 词汇，避免 Phase 3 报告里的 ownership 含义和 Phase 4 真正写入时发生漂移。

## 为什么 adapter 在 Phase 3 不能直接写文件

Phase 3 的目标是生成 inspectable planning result，而不是把内容直接写进用户环境。

在这个阶段禁止 adapter 写文件，原因有四个：

1. 先保证 planning result 可检查、可序列化、可测试。
2. 让 `supportStatus`、`renderMode`、ownership 和 provenance 先稳定下来。
3. 避免把宿主 merge 行为、trust gate 或真实文件系统副作用混入核心层。
4. 为 Phase 4 的 `plan -> diff -> apply`、`dry-run`、`rollback`、`doctor` 提供稳定输入。

因此，Phase 3 adapter 只能做 capability mapping 和 render planning，不能承担真实写盘职责。

## Phase 3 CLI 命令

Phase 3 把 planning result 暴露为两条真实 CLI surface：

- `omni-context generate targets --input <report-file> [--decisions <decision-file>] [--target <codex-cli|cursor|all>] [--output <plan-file>]`
- `omni-context report support --input <plan-file>`

`generate targets` 消费的是 Phase 2 `ImportReport` JSON。若提供 `--decisions`，命令会先执行冲突决策解析，再进入 planning；若不提供，则直接基于 report 事实和当前默认配置生成目标规划结果。`--output` 存在时写出 planning report JSON，不提供时直接输出 JSON 到 stdout。

`report support` 只消费 planning report JSON，不依赖真实宿主环境，也不会探测用户本机上的 `Codex CLI` 或 `Cursor` 配置。它的职责只是把 planning report 里的 support explanations 变成可读文本。

## Phase 3 四种 supportStatus

- `native`：artifact 已经是目标宿主可以直接消费的原生形态，Phase 3 保留 passthrough。
- `translated`：artifact 能稳定映射到目标宿主，但需要转换到新的文件面或配置面。
- `degraded`：artifact 只能保留部分语义，报告里必须明确说明损失点。
- `unsupported`：当前阶段不存在可信映射，planning 仍会保留该项并说明原因。

对应的落地方式由 `renderMode` 表达：

- `native-passthrough`
- `translated-file`
- `aggregated-overlay`
- `unrenderable`

两者必须同时看。比如 Cursor 的 text-only skill 会是 `degraded + translated-file`，而没有可移植 surface 的 command / agent 会是 `unsupported + unrenderable`。

## 为什么 Phase 3 停在 planning

Phase 3 故意停在“生成可检查规划结果”，不直接写入真实环境，原因是：

1. 先固定 `artifact x target` 的 support 解释、ownership 与 planned paths。
2. 让 `generate/report` 命令能够在无副作用前提下验证 contract 和 adapter 行为。
3. 为 Phase 4 的 `plan -> diff -> apply`、`dry-run`、`rollback`、`doctor` 提供稳定输入。

因此，看到 `.codex/config.toml`、`.cursor/mcp.json`、`.cursor/rules/*.mdc` 这类 planned path，并不代表文件已经被写入；它只代表当前 canonical model 在 Phase 3 的确定性规划结果。
