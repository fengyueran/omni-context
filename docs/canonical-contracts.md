# Canonical Contracts

## 目标

Phase 1 建立 Omni Context 的统一契约层，确保后续导入、解析、适配、安装和回滚都围绕同一份 canonical model 运作，而不是直接以任一宿主工具的原生配置格式作为内部真相源。

## 已交付的契约家族

- `CapabilityPackage`：用户可见的能力包 manifest，负责表达模块身份、来源、依赖、默认启用状态、目标兼容性与作用域模型。
- `ArtifactNode`：内部 artifact graph 节点，负责表达工件类型、目标支持情况、payload 与 provenance。
- `ScopeModel`：固定解析顺序为 `target filter -> global -> project -> explicit override`。
- `SupportStatus`：明确区分 `native`、`translated`、`degraded`、`unsupported`。
- `ResolutionDecision`：记录某个 `(artifact, target)` 最终为何得到该结果，包含 `selectedSource`、`overriddenBy`、`status`、`risk`。
- `ResolvedLockfile`：记录一次解析后的完整快照，而不是仅记录版本列表。
- `EffectiveConfigView`：面向用户解释最终生效配置的视图层输出。

## Scope Precedence

统一 precedence 为：

`target filter -> global -> project -> explicit override`

其中最关键的约束是：

- 先按 target 过滤，避免把不属于当前目标工具的模块和工件带入解析。
- `global -> project` 是固定顺序，项目级覆盖全局级。
- 同一 scope 内显式用户决策优先于模块默认值。

这也是 effective config 里 `selectedSource` 与 `overriddenBy` 的来源。

## Strict Lockfile 语义

`ResolvedLockfile` 代表解析快照，不是“依赖版本清单”。

它至少要固定这些信息：

- `schemaVersion`
- `generatedAt`
- `manifestDigest`
- `resolverVersion`
- `resolvedGraph`
- `effectiveConfig`
- `supportOutcomes`
- `ownershipClaims`

这保证了同一输入在同一解析器版本下，可以得到同一份 lockfile 快照，并为后续 `update`、`rollback`、`doctor` 和 drift 检查提供基线。

## 降级与失败建模入口

Phase 1 只定义建模入口，不实现最终适配策略，但必须提前保留这两个语义：

- `degraded with warning`
  适用于能力可继续执行，但映射不完整、存在兼容性折损或需要向用户展示清晰告警的情况。
- `hard fail`
  适用于会破坏配置一致性、安全边界或写入正确性的高风险情况。

因此：

- `SupportStatus` 负责表达映射质量。
- `ResolutionDecision.risk` 负责表达是否允许继续。

两者不能折叠成一个布尔值。
