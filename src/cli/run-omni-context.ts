import { runDoctorCommand as defaultRunDoctorCommand } from "../commands/doctor.js";
import { runGenerateTargetsCommand as defaultRunGenerateTargetsCommand } from "../commands/generate/targets.js";
import { runImportGithubCommand as defaultRunImportGithubCommand } from "../commands/import/github.js";
import { runImportLocalCommand as defaultRunImportLocalCommand } from "../commands/import/local.js";
import { runInstallCommand as defaultRunInstallCommand } from "../commands/install.js";
import { runListInstalledCommand as defaultRunListInstalledCommand } from "../commands/list/installed.js";
import { runRepairCommand as defaultRunRepairCommand } from "../commands/repair.js";
import { runReportSupportCommand as defaultRunReportSupportCommand } from "../commands/report/support.js";
import { runResolveConflictsCommand as defaultRunResolveConflictsCommand } from "../commands/resolve/conflicts.js";
import { runRollbackCommand as defaultRunRollbackCommand } from "../commands/rollback.js";
import { runSyncCommand as defaultRunSyncCommand } from "../commands/sync.js";
import { runUninstallCommand as defaultRunUninstallCommand } from "../commands/uninstall.js";
import { runUpdateCommand as defaultRunUpdateCommand } from "../commands/update.js";

const usageText = [
  "Usage:",
  "  omni-context import local --path <directory> [--subpath <subpath>] [--output <report-file>]",
  "  omni-context import github --repo <owner/repo> [--ref <ref>] [--subpath <subpath>] [--output <report-file>]",
  "  omni-context resolve conflicts --input <report-file>",
  "  omni-context generate targets --input <report-file> [--decisions <decision-file>] [--target <codex-cli|cursor|all>] [--output <plan-file>]",
  "  omni-context report support --input <plan-file>",
  "  omni-context install --plan <plan-file> [--scope <global|project>] [--target <codex-cli|cursor|all>] [--apply]",
  "  omni-context list installed [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--json]",
  "  omni-context sync [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]",
  "  omni-context update [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]",
  "  omni-context rollback [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]",
  "  omni-context repair [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]",
  "  omni-context uninstall [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--apply]",
  "  omni-context doctor [--scope <global|project|all>] [--target <codex-cli|cursor|all>] [--json]",
].join("\n");

export interface RunOmniContextCliDependencies {
  runGenerateTargetsCommand?: typeof defaultRunGenerateTargetsCommand;
  runInstallCommand?: typeof defaultRunInstallCommand;
  runImportLocalCommand?: typeof defaultRunImportLocalCommand;
  runImportGithubCommand?: typeof defaultRunImportGithubCommand;
  runListInstalledCommand?: typeof defaultRunListInstalledCommand;
  runDoctorCommand?: typeof defaultRunDoctorCommand;
  runReportSupportCommand?: typeof defaultRunReportSupportCommand;
  runRepairCommand?: typeof defaultRunRepairCommand;
  runRollbackCommand?: typeof defaultRunRollbackCommand;
  runResolveConflictsCommand?: typeof defaultRunResolveConflictsCommand;
  runSyncCommand?: typeof defaultRunSyncCommand;
  runUninstallCommand?: typeof defaultRunUninstallCommand;
  runUpdateCommand?: typeof defaultRunUpdateCommand;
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
  const runInstallCommand =
    dependencies.runInstallCommand ?? defaultRunInstallCommand;
  const runImportLocalCommand =
    dependencies.runImportLocalCommand ?? defaultRunImportLocalCommand;
  const runImportGithubCommand =
    dependencies.runImportGithubCommand ?? defaultRunImportGithubCommand;
  const runListInstalledCommand =
    dependencies.runListInstalledCommand ?? defaultRunListInstalledCommand;
  const runDoctorCommand =
    dependencies.runDoctorCommand ?? defaultRunDoctorCommand;
  const runReportSupportCommand =
    dependencies.runReportSupportCommand ?? defaultRunReportSupportCommand;
  const runRepairCommand =
    dependencies.runRepairCommand ?? defaultRunRepairCommand;
  const runRollbackCommand =
    dependencies.runRollbackCommand ?? defaultRunRollbackCommand;
  const runResolveConflictsCommand =
    dependencies.runResolveConflictsCommand ??
    defaultRunResolveConflictsCommand;
  const runSyncCommand = dependencies.runSyncCommand ?? defaultRunSyncCommand;
  const runUninstallCommand =
    dependencies.runUninstallCommand ?? defaultRunUninstallCommand;
  const runUpdateCommand =
    dependencies.runUpdateCommand ?? defaultRunUpdateCommand;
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

    if (commandGroup === "install") {
      await runInstallCommand(
        [commandName, ...rest].filter(
          (value): value is string => typeof value === "string",
        ),
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "list" && commandName === "installed") {
      await runListInstalledCommand(
        rest,
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "sync") {
      await runSyncCommand(
        [commandName, ...rest].filter(
          (value): value is string => typeof value === "string",
        ),
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "update") {
      await runUpdateCommand(
        [commandName, ...rest].filter(
          (value): value is string => typeof value === "string",
        ),
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "rollback") {
      await runRollbackCommand(
        [commandName, ...rest].filter(
          (value): value is string => typeof value === "string",
        ),
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "repair") {
      await runRepairCommand(
        [commandName, ...rest].filter(
          (value): value is string => typeof value === "string",
        ),
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "uninstall") {
      await runUninstallCommand(
        [commandName, ...rest].filter(
          (value): value is string => typeof value === "string",
        ),
        createCommandDependencies(dependencies),
      );
      return 0;
    }

    if (commandGroup === "doctor") {
      await runDoctorCommand(
        [commandName, ...rest].filter(
          (value): value is string => typeof value === "string",
        ),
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
