---
phase: 01-capability-model-and-scope-baseline
plan: 02
subsystem: contracts
tags: [ajv, json-schema, capability-package, scope-model, artifact-graph]
requires:
  - phase: 01-01
    provides: TypeScript/Vitest/Biome 工程基线与 contracts 入口
provides:
  - capability package、artifact node、scope model、support status 的 TypeScript 契约
  - 对应 JSON Schema 家族
  - Ajv 校验入口与 capability package 基础测试
affects: [phase-03, phase-04, canonical-contracts]
tech-stack:
  added: [ajv2020-json-schema-validation]
  patterns: [target-first-scope-model, canonical-schema-family, support-status-separation]
key-files:
  created:
    - src/domain/contracts/capability-package.ts
    - src/domain/contracts/artifact-node.ts
    - src/domain/contracts/scope-model.ts
    - src/domain/contracts/support-status.ts
    - src/domain/contracts/validators/validate-capability-package.ts
    - schema/capability-package.schema.json
    - tests/contracts/capability-package.test.ts
  modified:
    - src/domain/contracts/index.ts
key-decisions:
  - "target id 在 canonical model 中统一使用 kebab-case：codex-cli、cursor、claude-code。"
  - "capability package 直接包含 scope model，以保证 manifest 对作用域与 target filter 可直接表达。"
patterns-established:
  - "Pattern 1: JSON Schema 使用独立文件并通过固定 $id 组成 schema family。"
  - "Pattern 2: validator 通过 Ajv2020 统一加载 schema family，而不是把宿主格式耦合进契约层。"
requirements-completed: [MODL-01, SCOPE-01, SCOPE-02]
duration: 3min
completed: 2026-04-16
---

# Phase 1: 01-02 Summary

**已建立 capability package、artifact graph、scope model 和 support status 的统一契约，并用 JSON Schema 与 Ajv 校验固化。**

## Performance

- **Duration:** 3 min
- **Started:** 2026-04-16T01:20:16Z
- **Completed:** 2026-04-16T01:23:32Z
- **Tasks:** 3
- **Files modified:** 11

## Accomplishments
- 定义了 `CapabilityPackage`、`ArtifactNode`、`ScopeModel`、`SupportStatus` 等核心 TypeScript 契约。
- 建立了 `schema/` 下的 canonical schema family，并保持与内部模型一致。
- 增加了 `validateCapabilityPackage` 与三条基础测试，覆盖合法 manifest、必填字段失败和 `global -> project` 作用域表达。

## Task Commits

Each task was committed atomically:

1. **Task 1: 定义能力包与工件图的 TypeScript 契约** - `141a670` (feat)
2. **Task 2: 定义作用域模型与对应 JSON Schema** - `dc6ff1c` (feat)
3. **Task 3: 增加契约校验器与基础测试** - `707044e` (test)

**Plan metadata:** pending

## Files Created/Modified
- `src/domain/contracts/capability-package.ts` - 定义用户可见的能力包 manifest 契约。
- `src/domain/contracts/artifact-node.ts` - 定义内部 artifact graph 节点和 target 支持记录。
- `src/domain/contracts/scope-model.ts` - 定义 target-first 的 scope layering 与显式 override。
- `src/domain/contracts/support-status.ts` - 定义 `native`、`translated`、`degraded`、`unsupported` 支持级别。
- `src/domain/contracts/validators/validate-capability-package.ts` - 用 Ajv2020 执行 manifest 校验。
- `schema/*.schema.json` - 固化 capability package、artifact node、scope model、support status 的 schema。
- `tests/contracts/capability-package.test.ts` - 覆盖 Wave 2 的基础契约语义。

## Decisions Made
- 统一 target key 使用 `codex-cli` / `cursor` / `claude-code`，避免在不同层混用 camelCase 与 kebab-case。
- 让 `scope` 成为 capability package 的一等字段，而不是适配器阶段的派生结构。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 修正 Ajv2020 的 TypeScript 导入方式**
- **Found during:** Task 3 (增加契约校验器与基础测试)
- **Issue:** `ajv/dist/2020.js` 的默认导入在当前 `NodeNext` + TypeScript 组合下没有 construct signature，导致 `typecheck` 失败。
- **Fix:** 改用具名导入 `Ajv2020` 并保持类型导入显式化。
- **Files modified:** `src/domain/contracts/validators/validate-capability-package.ts`
- **Verification:** `pnpm typecheck` 通过。
- **Committed in:** `707044e` (part of task commit)

**2. [Rule 3 - Blocking] 对齐 Biome 的 import/order 与测试写法要求**
- **Found during:** Task 3 (增加契约校验器与基础测试)
- **Issue:** `Biome` 对 import 排序和 `delete` 运算符有额外约束，导致 `pnpm lint` 失败。
- **Fix:** 调整 import 顺序，并把删除字段改为赋值 `undefined` 的方式。
- **Files modified:** `tests/contracts/capability-package.test.ts`
- **Verification:** `pnpm lint` 通过。
- **Committed in:** `707044e` (part of task commit)

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** 都是为保证契约实现与工具链约束一致所必需，没有引入范围外逻辑。

## Issues Encountered
- 红灯阶段来自缺失 validator 文件，符合 TDD 预期。
- 绿灯阶段主要耗时在类型系统与 lint 规则收口，核心模型本身没有返工。

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Wave 3 可以直接在现有契约上补 resolution decision、resolved lockfile 与 effective config view。
- 现有 schema family 已经为 `degraded` / `unsupported` 和 target-first scope merge 提供基础表达能力。

---
*Phase: 01-capability-model-and-scope-baseline*
*Completed: 2026-04-16*
