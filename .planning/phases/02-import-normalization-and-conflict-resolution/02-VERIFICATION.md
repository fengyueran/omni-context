---
phase: 02-import-normalization-and-conflict-resolution
verified: 2026-04-20T01:55:15Z
status: gaps_found
score: 18/19 must-haves verified
gaps:
  - truth: "用户可以通过 CLI 触发 local import、GitHub import 和冲突解决流程。"
    status: failed
    reason: "命令处理函数与文档都存在，但仓库没有 `bin`、`oclif` 或其他可执行 runner 接线；当前命令仅在测试中被直接调用，终端用户无法实际执行文档声明的 `omni-context import ...` / `resolve conflicts`。"
    artifacts:
      - path: "package.json"
        issue: "缺少 `bin` / `oclif` CLI 入口声明。"
      - path: "src/commands/index.ts"
        issue: "仅做 barrel 导出，没有连接到可执行 CLI runner。"
      - path: "docs/import-and-conflict-resolution.md"
        issue: "文档声明了用户可执行命令，但代码库没有对应可运行入口。"
    missing:
      - "新增实际 CLI runner 或 oclif command wiring，把 `runImportLocalCommand`、`runImportGithubCommand`、`runResolveConflictsCommand` 暴露为可执行命令。"
      - "在 package metadata 中声明 `bin` 或 `oclif` 入口，并补充最小 smoke test，验证 `omni-context import ...` 与 `omni-context resolve conflicts ...` 可直接运行。"
---

# Phase 2: 导入、规范化与冲突决策 Verification Report

**Phase Goal:** 用户可以把外部模块导入为统一内部表示，并在写入目标工具前完成校验、冲突检测和决策追踪；首个重点验证对象为 `everything-claude-code`。  
**Verified:** 2026-04-20T01:55:15Z  
**Status:** gaps_found  
**Re-verification:** 否，首次核验

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Phase 2 的导入结果可以统一表达来源、识别摘要、schema 校验和冲突解释。 | ✓ VERIFIED | `src/domain/contracts/import-report.ts` 定义统一 handoff；`src/import-pipeline/diagnostics/build-import-report.ts` 组装 `source/recognition/schema/conflicts/packages`。 |
| 2 | 导入阶段的 schema 错误可以定位到具体 `instancePath` 和 `schemaPath`。 | ✓ VERIFIED | `src/domain/contracts/validators/validate-import-report.ts` 在错误消息中嵌入 `instancePath=` 与 `schemaPath=`；`src/cli/format-import-report.ts` 输出二者；`tests/contracts/import-report.test.ts` 覆盖。 |
| 3 | 识别摘要会显式保留 `mapped`、`partial`、`unmapped`、`skipped` 四类结果。 | ✓ VERIFIED | `src/domain/contracts/import-diagnostics.ts` 固定四桶；`src/import-pipeline/recognizers/recognize-source-snapshot.ts` 返回四桶；local/github 测试都断言 `unmapped` 与 `skipped`。 |
| 4 | 交互式冲突动作在进入 resolution-engine 之前已经被固定为 `skip`、`rename`、`override`。 | ✓ VERIFIED | `src/domain/contracts/interactive-resolution.ts` 固定 action union；`src/domain/contracts/validators/validate-interactive-resolution-decision.ts` 拒绝非法动作；`tests/contracts/import-report.test.ts` 覆盖 `vendor` 非法动作。 |
| 5 | 用户可以把本地目录读取为统一 source snapshot。 | ✓ VERIFIED | `src/import-pipeline/source-providers/local-source-provider.ts` 生成 `provider=local`、`resolvedRef=sha256:*` 的 `SourceSnapshot`；`tests/import-pipeline/import-local-capability-package.test.ts` 覆盖。 |
| 6 | 本地导入结果同时包含 provenance、识别摘要和 schema 校验结果。 | ✓ VERIFIED | `src/application/use-cases/import-local-capability-package.ts` 串联 provider -> recognizer -> normalizer -> validation -> report；local import 测试断言 `source/recognition/schema/conflicts/packages`。 |
| 7 | 未识别目录与跳过文件不会静默丢失。 | ✓ VERIFIED | `src/import-pipeline/recognizers/recognize-source-snapshot.ts` 将未知文件放入 `unmapped`、binary/out-of-scope 放入 `skipped`；local/github 测试均覆盖。 |
| 8 | 用户可以把 GitHub 仓库导入为统一 source snapshot，并得到可复现的 commit 锚点。 | ✓ VERIFIED | `src/import-pipeline/source-providers/github-source-provider.ts` 先解析 ref，再请求 commit，再下载 tarball，并把 `resolvedRef` 固定为 40 位 commit SHA；`tests/import-pipeline/import-github-capability-package.test.ts` 覆盖。 |
| 9 | `everything-claude-code` 被当成普通 GitHub source sample，而不是硬编码特例。 | ✓ VERIFIED | `rg` 结果显示仓库名只出现在 tests/fixtures 中，`src/` 中没有 `everything-claude-code` / `affaan-m/everything-claude-code` 分支逻辑。 |
| 10 | GitHub 导入同样输出来源、识别摘要和未识别诊断。 | ✓ VERIFIED | `src/application/use-cases/import-github-capability-package.ts` 与本地导入共用 recognizer/normalizer/report builder；GitHub 测试断言 `mapped/unmapped/skipped` 与 `source.provider=github`。 |
| 11 | 安装前可以检测命名、路径、版本和目标能力冲突。 | ✓ VERIFIED | `src/application/use-cases/resolve-import-conflicts.ts` 汇总 `detectNameConflicts`、`detectPathConflicts`、`detectVersionConflicts`、`detectTargetSupportConflicts`；`tests/resolution-engine/resolve-import-conflicts.test.ts` 覆盖四类冲突。 |
| 12 | 每个冲突都有推荐动作，并能记录最终 `skip`、`rename`、`override` 决策。 | ✓ VERIFIED | `src/resolution-engine/decision-policies/recommend-resolution-action.ts` 提供推荐；`src/resolution-engine/decision-ledger/apply-resolution-ledger.ts` 记录 ledger；resolution-engine 测试覆盖三种动作。 |
| 13 | 最终解释视图能说明结果来自哪个模块和哪条决策。 | ✓ VERIFIED | `src/resolution-engine/effective-config/build-conflict-explanations.ts` 输出 `selectedSource`、`overriddenBy`、`chosenAction`、`reason`；对应测试断言这些字段存在。 |
| 14 | 用户可以通过 CLI 触发 local import、GitHub import 和冲突解决流程。 | ✗ FAILED | `src/commands/import/local.ts`、`src/commands/import/github.ts`、`src/commands/resolve/conflicts.ts` 只有 handler；`src/commands/index.ts` 仅导出函数；`package.json` 没有 `bin` / `oclif`；搜索结果显示 handler 只在 tests 中被调用。 |
| 15 | CLI 输出必须同时显示 `source`、`recognition`、`schema`、`conflicts` 四段报告。 | ✓ VERIFIED | `src/cli/format-import-report.ts` 固定四段输出；`tests/commands/import-and-resolve.test.ts` 断言四段标题与 summary bucket。 |
| 16 | 交互式流程必须让用户选择 `skip`、`rename`、`override`，并展示推荐动作与最终来源说明。 | ✓ VERIFIED | `src/cli/prompt-for-conflict-resolution.ts` 只提供三种动作并把推荐动作排首位；`src/commands/resolve/conflicts.ts` 输出最终 explanation；命令测试断言 call order 和 explanation 字段。 |
| 17 | local import 和 GitHub import 使用同一套 `mapped`、`partial`、`unmapped`、`skipped` 识别口径。 | ✓ VERIFIED | `src/import-pipeline/contracts/source-normalizer.ts` / `source-recognizer.ts` 固定 RecognizedArtifactSet；local/github 均复用 `recognizeSourceSnapshot()` 与 `normalizeRecognizedArtifacts()`。 |
| 18 | 执行 Phase 2 的导入或冲突命令前，所需 CLI 与 semver 依赖已经固定。 | ✓ VERIFIED | `package.json` 固定 `@oclif/core`、`@inquirer/prompts`、`semver`、`tar`、`jsonc-parser`、`@iarna/toml`、`gray-matter`。 |
| 19 | 当导入报告缺少必填 diagnostics 或包含非法冲突动作时，contract tests 会在实现阶段直接拦截。 | ✓ VERIFIED | `tests/contracts/import-report.test.ts` 覆盖缺失 `unmapped` / `skipped` 和非法 action；`validateImportReport()` 与 `validateInteractiveResolutionDecision()` 运行时生效。 |

**Score:** 18/19 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `src/domain/contracts/import-report.ts` | 统一 `ImportReport` 契约 | ✓ VERIFIED | 契约存在且被 `build-import-report.ts`、CLI formatter、tests 消费。 |
| `src/domain/contracts/validators/validate-import-report.ts` | 导入报告 schema validator | ✓ VERIFIED | 已加载 Phase 1 + Phase 2 schema family，并输出带 `instancePath`/`schemaPath` 的错误。 |
| `src/import-pipeline/source-providers/local-source-provider.ts` | 本地目录 -> `SourceSnapshot` | ✓ VERIFIED | 文件存在、实现完整、被 `import-local-capability-package.ts` 和测试调用。 |
| `src/application/use-cases/import-local-capability-package.ts` | 本地导入 use case | ✓ VERIFIED | 已连到 provider / recognizer / normalizer / validator / report builder。 |
| `src/import-pipeline/source-providers/github-source-provider.ts` | GitHub archive-first provider | ✓ VERIFIED | 会解析 ref、请求 commit、下载 tarball、提取后复用 local walker。 |
| `src/application/use-cases/import-github-capability-package.ts` | GitHub 导入 use case | ✓ VERIFIED | 已连到 GitHub provider 和共享 pipeline；GitHub tests 通过。 |
| `src/application/use-cases/resolve-import-conflicts.ts` | 冲突检测与决策应用总入口 | ✓ VERIFIED | 汇总四类 detector、validator、ledger 与 explanation builder。 |
| `src/resolution-engine/decision-ledger/apply-resolution-ledger.ts` | `skip` / `rename` / `override` ledger | ✓ VERIFIED | 不改写原始 artifact id，保留 rename/override provenance。 |
| `src/cli/format-import-report.ts` | 四段式报告 formatter | ✓ VERIFIED | 标准输出稳定，命令测试断言四段标题与 schema path 明细。 |
| `src/commands/import/local.ts` | local import CLI entrypoint | ⚠️ HOLLOW | 处理函数存在，但没有可执行 CLI runner；当前只通过测试直接调用。 |
| `src/commands/import/github.ts` | GitHub import CLI entrypoint | ⚠️ HOLLOW | 同上。 |
| `src/commands/resolve/conflicts.ts` | resolve conflicts CLI entrypoint | ⚠️ HOLLOW | 同上。 |
| `package.json` | 可执行 CLI surface | ✗ MISSING | 仅有脚本和依赖，没有 `bin`、`oclif` 或其他终端命令入口声明。 |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `src/domain/contracts/validators/validate-import-report.ts` | `schema/import-report.schema.json` | Ajv2020 schema family | ✓ WIRED | `gsd-tools verify key-links` 通过。 |
| `src/domain/contracts/interactive-resolution.ts` | `src/domain/contracts/import-conflict.ts` | fixed conflict action model | ✓ WIRED | `rename` 等 action 在 schema/type 中固定。 |
| `src/import-pipeline/source-providers/local-source-provider.ts` | `src/domain/contracts/source-snapshot.ts` | `SourceSnapshot` output | ✓ WIRED | provider 直接返回 `SourceSnapshot`。 |
| `src/application/use-cases/import-local-capability-package.ts` | `src/domain/contracts/validators/validate-capability-package.ts` | import-time schema validation | ✓ WIRED | use case 显式调用 `validateCapabilityPackage()`。 |
| `src/shared/github/parse-github-source-ref.ts` | `src/import-pipeline/source-providers/github-source-provider.ts` | parsed owner/repo/ref/subpath inputs | ✓ WIRED | provider 通过 parser 解析 GitHub source ref。 |
| `src/import-pipeline/source-providers/github-source-provider.ts` | `src/domain/contracts/source-snapshot.ts` | resolvedRef commit SHA | ✓ WIRED | provider 输出 `provider=github`、`resolvedRef=<commit sha>`。 |
| `src/resolution-engine/conflict-detectors/detect-path-conflicts.ts` | `src/domain/contracts/resolution-decision.ts` | hard-fail escalation | ✓ WIRED | path 冲突升为 `hard-fail`，后续进入 decision / explanation。 |
| `src/resolution-engine/decision-ledger/apply-resolution-ledger.ts` | `src/domain/contracts/effective-config-view.ts` | `selectedSource` / `overriddenBy` provenance | ✓ WIRED | ledger 结果被 explanation builder 转为 effective config。 |
| `src/commands/import/github.ts` | `src/application/use-cases/import-github-capability-package.ts` | command execution | ✓ WIRED | handler 内直接调用 use case。 |
| `src/commands/resolve/conflicts.ts` | `src/application/use-cases/resolve-import-conflicts.ts` | detect before prompt, resolve after prompt | ✓ WIRED | call order 已由命令测试覆盖。 |
| `src/cli/prompt-for-conflict-resolution.ts` | `src/application/use-cases/resolve-import-conflicts.ts` | structured `userDecisions` handoff | ✓ WIRED | prompt 产出 `InteractiveResolutionDecision[]`。 |
| `src/import-pipeline/contracts/source-provider.ts` | `src/domain/contracts/source-snapshot.ts` | `loadSnapshot` output | ✓ WIRED | contract 固定 ingest 输出。 |
| `src/import-pipeline/contracts/source-normalizer.ts` | `src/domain/contracts/import-report.ts` | canonical import report assembly input | ✓ WIRED | normalizer 输出被 report builder 消费。 |
| `package.json` | `src/commands/*.ts` | executable CLI runner / `bin` wiring | ✗ NOT_WIRED | package metadata 中没有 `bin` / `oclif`；`runImport*` / `runResolve*` 只在 tests 中被直接导入。 |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| `src/application/use-cases/import-local-capability-package.ts` | `snapshot`, `recognizedArtifacts`, `normalized`, `schemaValidationResults` | `loadLocalSourceSnapshot()` -> `recognizeSourceSnapshot()` -> `normalizeRecognizedArtifacts()` -> `validateCapabilityPackage()` | Yes | ✓ FLOWING |
| `src/application/use-cases/import-github-capability-package.ts` | `snapshot`, `recognizedArtifacts`, `normalized`, `schemaValidationResults` | `loadGithubSourceSnapshot()` -> shared recognizer/normalizer -> package validation | Yes | ✓ FLOWING |
| `src/import-pipeline/diagnostics/build-import-report.ts` | `source/recognition/schema/conflicts/packages` | pipeline stage outputs | Yes | ✓ FLOWING |
| `src/application/use-cases/resolve-import-conflicts.ts` | `conflicts`, `decisions`, `ledger`, `effectiveConfig` | `report + userDecisions` -> detector set -> ledger -> explanation builder | Yes | ✓ FLOWING |
| `src/commands/import/local.ts` / `src/commands/import/github.ts` / `src/commands/resolve/conflicts.ts` | `report`, `output`, `userDecisions`, `result` | command handlers | No executable CLI source path | ✗ DISCONNECTED |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Phase 2 contracts / import pipeline / resolution / commands 测试通过 | `pnpm test -- tests/contracts/import-report.test.ts tests/import-pipeline/import-local-capability-package.test.ts tests/import-pipeline/import-github-capability-package.test.ts tests/resolution-engine/resolve-import-conflicts.test.ts tests/commands/import-and-resolve.test.ts` | `9` 个测试文件、`40` 个测试全部通过 | ✓ PASS |
| TypeScript 类型检查通过 | `pnpm typecheck` | `tsc --noEmit` 退出码 `0` | ✓ PASS |
| CLI 包元数据暴露可执行入口 | `node - <<'NODE' ... process.exit(pkg.bin ? 0 : 1) ... NODE` | 输出 `{ "bin": null, "oclif": null, ... }`，退出码 `1` | ✗ FAIL |
| 仓库 lint 清洁度 | `pnpm lint` | Biome 报 `9` 个问题；其中若干位于 Phase 02 文件 | ✗ FAIL |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| `IMPT-01` | `02-02`, `02-05` | 用户可以从本地目录导入模块并转换为系统内部统一表示 | ✓ SATISFIED | `loadLocalSourceSnapshot()`、`importLocalCapabilityPackage()`、local import tests。 |
| `IMPT-02` | `02-03`, `02-05` | 用户可以从 GitHub 仓库导入模块并转换为系统内部统一表示 | ✓ SATISFIED | `loadGithubSourceSnapshot()`、`importGithubCapabilityPackage()`、ECC fixture tests。 |
| `IMPT-03` | `02-01`, `02-02`, `02-03`, `02-05`, `02-06` | 用户可以看到来源信息、可识别能力和未识别内容诊断 | ✓ SATISFIED | `ImportReport` 四段模型、formatter、local/github tests。 |
| `IMPT-04` | `02-01`, `02-02`, `02-05`, `02-06` | 用户可以在导入阶段校验 manifest schema | ✓ SATISFIED | `validateImportReport()`、`validateCapabilityPackage()`、contract tests、schema error rendering。 |
| `CNFL-01` | `02-01`, `02-04` | 用户可以在安装前检测命名、路径、版本和目标工具能力冲突 | ✓ SATISFIED | 四类 detector 与 resolution-engine 测试。 |
| `CNFL-02` | `02-04`, `02-05` | 用户可以通过交互式流程选择 `skip`、`rename`、`override` | ✗ BLOCKED | prompt/handler 已实现，但没有实际 CLI runner，终端用户当前无法触发该交互流程。 |
| `CNFL-04` | `02-01`, `02-04`, `02-05` | 用户可以查看最终生效配置的来源说明 | ✓ SATISFIED | `buildConflictExplanations()`、`runResolveConflictsCommand()` 输出 `selectedSource` / `overriddenBy` / `reason`。 |

**Orphaned requirements:** 无。Phase 02 各 PLAN frontmatter 中声明的唯一 requirement 集合为 `IMPT-01`、`IMPT-02`、`IMPT-03`、`IMPT-04`、`CNFL-01`、`CNFL-02`、`CNFL-04`，与用户要求和 `REQUIREMENTS.md` 的 Phase 02 映射一致。

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| `package.json` | `1-31` | 文档声明有 CLI，但包元数据没有 `bin` / `oclif` | 🛑 Blocker | 用户无法真正执行导入和冲突解决命令。 |
| `src/application/use-cases/resolve-import-conflicts.ts` | `1-16` | lint import-order 问题 | ⚠️ Warning | 不影响行为，但说明 verification loop 未完全清洁。 |
| `src/domain/contracts/import-diagnostics.ts` | `54-86` | lint format 问题 | ⚠️ Warning | 不影响运行时，但代码风格未达标。 |
| `tests/resolution-engine/resolve-import-conflicts.test.ts` | `1-7`, `242-287` | lint import-order / format 问题 | ℹ️ Info | 测试仍通过，但仓库 `pnpm lint` 失败。 |
| `src/resolution-engine/conflict-detectors/detect-name-conflicts.ts` | `1-45` | lint format 问题 | ℹ️ Info | 不影响 Phase 02 核心行为。 |
| `src/resolution-engine/conflict-detectors/detect-target-support-conflicts.ts` | `1-46` | lint format 问题 | ℹ️ Info | 不影响 Phase 02 核心行为。 |
| `src/resolution-engine/decision-ledger/apply-resolution-ledger.ts` | `21-24`, `149-152` | lint format 问题 | ℹ️ Info | 不影响 ledger 行为，但降低收口质量。 |

### Human Verification Required

### 1. 真实 GitHub 导入冒烟

**Test:** 在补上 CLI runner 后，执行 `omni-context import github --repo affaan-m/everything-claude-code --ref main`。  
**Expected:** 输出四段报告，`resolvedRef` 为真实 commit SHA，且不写入任何目标工具文件。  
**Why human:** 当前 repo 内验证使用 mocked GitHub API/tarball 提取，未直接覆盖真实网络与 tarball 内容差异。

### 2. 真实交互 prompt 冒烟

**Test:** 在补上 CLI runner 后，执行 `omni-context resolve conflicts --input <report.json>`，分别测试取消、`rename`、`override`。  
**Expected:** 推荐动作排在首位；取消时返回可诊断错误；成功时输出 `selectedSource`、`overriddenBy`、`chosenAction`、`reason`。  
**Why human:** 终端 prompt 的真实交互和取消行为目前只通过依赖注入 mock 进行了单元测试。

### Gaps Summary

Phase 02 的核心 domain / pipeline / resolution 层已经基本达标：本地导入、GitHub 导入、四段 diagnostics、schema 校验、四类冲突检测、三种交互决策与来源解释都有实装和测试证据，`everything-claude-code` 也确实只被当作样本 fixture，而不是源码里的硬编码分支。

阻塞点集中在用户入口层。仓库文档和 plan 05 把这套能力表述为“可执行 CLI 命令”，但代码库目前只有命令处理函数，没有实际 `bin` / `oclif` / runner 接线。因此，Phase 02 在“内部实现能力”层面大体完成，在“用户可直接通过 CLI 使用”这一 must-have 上未完成，整体应判定为 `gaps_found`，需要补完 CLI 暴露层后再做一次 re-verification。

---

_Verified: 2026-04-20T01:55:15Z_  
_Verifier: Claude (gsd-verifier)_
