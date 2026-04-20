# 导入与冲突决策 CLI

本阶段交付三个用户可执行命令：

- `omni-context import local --path <directory> [--subpath <subpath>] [--output <report-file>]`
- `omni-context import github --repo <owner/repo> [--ref <ref>] [--subpath <subpath>] [--output <report-file-path>]`
- `omni-context resolve conflicts --input <report-file>`

## GitHub 输入形式

`import github` 接受以下仓库输入：

- `owner/repo`
- `owner/repo --ref main`
- `owner/repo --ref main --subpath skills/react-patterns`

上游 GitHub importer 内部也兼容 `owner/repo#ref:subpath` 这类组合语义，但对 CLI 用户暴露的稳定输入面仍然是 `--repo`、`--ref`、`--subpath` 三个 flag。

## report handoff

`import local` 和 `import github` 在提供 `--output` 时，会把原始 `ImportReport` JSON 直接写入磁盘，不增加任何 CLI 包装层。

`resolve conflicts --input <report-file>` 会读取这份同构 JSON，先运行 `detectAndRecommendImportConflicts(report)` 获取完整冲突事实、推荐动作和来源线索，再进入交互式 prompt，最后把 `userDecisions` 交给 `resolveImportConflicts({ report, userDecisions })` 作为唯一 apply handoff。

## 四段报告

导入命令的标准输出固定为四段：

1. `Source`
2. `Recognition`
3. `Schema`
4. `Conflicts`

其中：

- `Recognition` 会显式输出 `mapped`、`partial`、`unmapped`、`skipped` 四类计数。
- `Schema` 在失败时会打印 `instancePath` 与 `schemaPath`，便于直接定位 contract 问题。
- `Conflicts` 只展示当前报告中已知的冲突事实，不会提前写入目标工具。

## 冲突动作

交互式冲突决策只提供三种动作：

- `skip`
- `rename`
- `override`

prompt 会把推荐动作放在首位展示。选择 `rename` 时，CLI 会继续要求输入 `finalArtifactId`，并在最终结构化决策中同时保留 `originalArtifactId` 与 `finalArtifactId`。最终解释视图会输出 `selectedSource`、`overriddenBy`、`chosenAction` 和 `reason`。

## 阶段边界

Phase 2 停止在导入、规范化和冲突决策。

这意味着当前命令只负责：

- 读取本地目录或 GitHub 仓库
- 规范化为 canonical `ImportReport`
- 暴露 schema 与冲突诊断
- 采集用户的冲突决策并生成解释视图

当前阶段不会：

- 写入 `Codex CLI` 或 `Cursor` 目标文件
- 执行安装、同步、回滚或 doctor
- 进行 silent auto-merge 或 vendor 写入
