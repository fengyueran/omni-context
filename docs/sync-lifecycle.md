# 安装与同步生命周期

## 目标

Phase 4 的职责不是重新定义 canonical model，也不是重做 Phase 3 的 target planning，而是把已经可检查的 `TargetPlanningReport` 安全推进到真实宿主环境，并让后续的 `install`、`sync`、`update`、`rollback`、`repair`、`uninstall`、`doctor` 全部共享同一套生命周期真相源。

核心原则只有一个：

`plan -> diff -> apply`

也就是说，任何会触碰文件系统的动作都必须先从 planning report 生成 deterministic preview，再由 apply 层执行真实写入。没有 preview，就不允许直接改宿主环境。

## 为什么 Phase 4 从 `TargetPlanningReport` 开始

Phase 3 已经固定了这些关键信息：

- 每个 `artifact x target` 的 `outputPath`
- `ownershipMode`
- `deleteOnUninstall`
- `reasonCode`
- `selectedSource`
- `inputArtifacts`

这些字段已经足够支撑 dry-run diff、install status、rollback anchor、repair explain 和 doctor diagnostics。Phase 4 不应再回到 source provider 或 adapter 内部重新推断，否则 planning 与 lifecycle 会再次漂移。

## Managed State、Transaction Log 与 Rollback Anchor

Phase 4 新增两类核心 contract：

- `ManagedInstallationState`
  用来保存当前受管安装状态，至少包含 manifest/source digest、applied planning digest、已安装模块视图、受管 artifact 视图，以及最后一次成功事务元数据。
- `LifecycleTransaction`
  用来保存一次 preview/apply/rollback 的 deterministic 结果，包含 rows、touched paths、backup pointers、status 与 diagnostics。

两者的关系是：

1. `TargetPlanningReport` 进入 preview builder
2. preview builder 生成 `LifecycleTransaction`
3. apply 成功后更新 `ManagedInstallationState`
4. 成功事务成为 rollback anchor

因此 rollback 不是“全盘恢复到某个未知历史快照”，而是“回到上一条成功事务声明过的受管状态”。

## Ownership-aware Merge 是硬约束

共享文件不能整文件盲覆盖。Phase 4 必须严格复用 Phase 3 已有的 ownership 语义：

- `authoritative-state`
- `generated-artifact`
- `user-owned-overlay`

这三类路径的处理方式不同：

- `authoritative-state`：允许生命周期命令直接重建和删除
- `generated-artifact`：允许受管 apply / repair / uninstall
- `user-owned-overlay`：默认只做 overlay 或 explain，不能静默覆盖用户手改内容

这也是为什么 `repair` 和 `uninstall` 不能只看路径是否存在，而必须同时看 `ownershipMode` 和 `deleteOnUninstall`。

## Dry-run、Apply、Rollback、Repair、Uninstall、Doctor 如何复用同一套 contract

- `install`
  从 planning report 生成 preview；默认只展示 diff，只有显式 apply 才写入并持久化 managed state。
- `sync`
  读取受管 state，重建 desired plan，再对当前环境生成新的 preview。
- `update`
  刷新来源版本，重新执行 import / resolve / planning，再生成 preview 与 apply。
- `rollback`
  锚定最后一次成功事务，按 backup pointer 和 managed state 回退。
- `repair`
  只对 Omni Context 拥有 ownership 的路径做修复；对 overlay 只给诊断。
- `uninstall`
  只删除允许删除的受管输出，不误删用户自管 surface。
- `doctor`
  默认只读，输出环境依赖、trust gate、ownership 冲突、drift、unsupported / degraded explain。

## Phase 4 CLI 命令面

Phase 4 对外暴露的 lifecycle surface 现在固定为：

- `omni-context install --plan <plan-file> [--scope <global|project>] [--target <codex-cli|cursor|all>] [--apply]`
- `omni-context list installed [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--json]`
- `omni-context sync [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]`
- `omni-context update [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]`
- `omni-context rollback [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]`
- `omni-context repair [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]`
- `omni-context uninstall [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]`
- `omni-context doctor [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--json]`

其中有几个行为边界必须保持稳定：

- `install`、`sync`、`update`、`rollback`、`repair`、`uninstall` 都默认 preview-first，只有显式 `--apply` 才会真正改写文件。
- `list installed` 只读中央 state-store，不扫描宿主文件猜测状态。
- `doctor` 也默认只读，并且文本输出与 `--json` 输出共享同一套诊断语义。

## 命令边界说明

### `install`

- 输入是已经生成好的 `TargetPlanningReport`
- 默认输出 deterministic preview
- `--apply` 后才会写入目标路径、记录 transaction、持久化 managed state

### `list installed`

- 输出模块 id、来源、version digest、scope、target 与 install status
- 数据来源永远是受管 state-store，而不是宿主路径扫描

### `sync`

- 复用受管 session / state 里的 desired planning metadata
- 重新对当前文件系统现实生成 drift-aware preview
- 只修复受管路径，不绕过 ownership 约束

### `update`

- 先刷新来源，再重新生成 desired planning
- 之后才进入 preview / apply
- update diagnostics 必须明确说明“这是刷新来源后的新 desired state”，而不是简单重放旧 transaction

### `rollback`

- 只锚定到最后一次成功 transaction
- 依赖 backup pointer 恢复已触达路径
- 没有 backup 的新建文件会被删除，但不会跨 scope 恢复无关路径

### `repair`

- 聚焦 managed drift 与 missing paths
- `user-owned-overlay` 只输出 explain，不静默覆盖用户内容

### `uninstall`

- 只删除 `deleteOnUninstall` 为真或 ownership 明确允许删除的输出
- `AGENTS.md` 这类 overlay surface 不做整文件误删

### `doctor`

- 输出五类诊断：environment、trust、drift、ownership、support
- `project-trust-required`、unsupported、degraded 和 overlay explain 都沿用 Phase 3/4 的 shared reason 语义
- 诊断是 explain-first，而不是只有一个 pass/fail 布尔值

## 阶段边界

Phase 4 解决的是“如何安全执行 lifecycle”。

它不解决：

- MCP 密钥与凭据的安全 merge 细节
- 第三宿主 `Claude Code` 的正式 lifecycle 适配
- registry / profile / marketplace 等扩展能力

这些都属于后续阶段。
