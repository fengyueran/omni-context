import { runGenerateTargetsCommand as defaultRunGenerateTargetsCommand } from "../commands/generate/targets.js";
import { runImportGithubCommand as defaultRunImportGithubCommand } from "../commands/import/github.js";
import { runImportLocalCommand as defaultRunImportLocalCommand } from "../commands/import/local.js";
import { runReportSupportCommand as defaultRunReportSupportCommand } from "../commands/report/support.js";
import { runResolveConflictsCommand as defaultRunResolveConflictsCommand } from "../commands/resolve/conflicts.js";

const usageText = [
  "Usage:",
  "  omni-context import local --path <directory> [--subpath <subpath>] [--output <report-file>]",
  "  omni-context import github --repo <owner/repo> [--ref <ref>] [--subpath <subpath>] [--output <report-file>]",
  "  omni-context resolve conflicts --input <report-file>",
  "  omni-context generate targets --input <report-file> [--decisions <decision-file>] [--target <codex-cli|cursor|all>] [--output <plan-file>]",
  "  omni-context report support --input <plan-file>",
].join("\n");

export interface RunOmniContextCliDependencies {
  runGenerateTargetsCommand?: typeof defaultRunGenerateTargetsCommand;
  runImportLocalCommand?: typeof defaultRunImportLocalCommand;
  runImportGithubCommand?: typeof defaultRunImportGithubCommand;
  runReportSupportCommand?: typeof defaultRunReportSupportCommand;
  runResolveConflictsCommand?: typeof defaultRunResolveConflictsCommand;
  writeStdout?: (output: string) => void;
  writeStderr?: (output: string) => void;
}

function createCommandDependencies(
  dependencies: RunOmniContextCliDependencies,
): { writeStdout?: (output: string) => void } {
  return {
    writeStdout: dependencies.writeStdout,
  };
}

function writeUsage(
  writeStdout: RunOmniContextCliDependencies["writeStdout"],
): void {
  writeStdout?.(`${usageText}\n`);
}

function formatCliError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown CLI error";
}

/**
 * Execute the Phase 2 top-level CLI surface by routing the first two argv
 * tokens to the existing handler contracts without changing their interfaces.
 */
export async function runOmniContextCli(
  argv: string[],
  dependencies: RunOmniContextCliDependencies = {},
): Promise<number> {
  const runGenerateTargetsCommand =
    dependencies.runGenerateTargetsCommand ?? defaultRunGenerateTargetsCommand;
  const runImportLocalCommand =
    dependencies.runImportLocalCommand ?? defaultRunImportLocalCommand;
  const runImportGithubCommand =
    dependencies.runImportGithubCommand ?? defaultRunImportGithubCommand;
  const runReportSupportCommand =
    dependencies.runReportSupportCommand ?? defaultRunReportSupportCommand;
  const runResolveConflictsCommand =
    dependencies.runResolveConflictsCommand ??
    defaultRunResolveConflictsCommand;
  const [commandGroup, commandName, ...rest] = argv;

  try {
    if (commandGroup === "import" && commandName === "local") {
      await runImportLocalCommand(
        rest,
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "import" && commandName === "github") {
      await runImportGithubCommand(
        rest,
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "resolve" && commandName === "conflicts") {
      await runResolveConflictsCommand(
        rest,
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "generate" && commandName === "targets") {
      await runGenerateTargetsCommand(
        rest,
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "report" && commandName === "support") {
      await runReportSupportCommand(
        rest,
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    writeUsage(dependencies.writeStdout);
    return 1;
  } catch (error) {
    dependencies.writeStderr?.(`${formatCliError(error)}\n`);
    return 1;
  }
}
