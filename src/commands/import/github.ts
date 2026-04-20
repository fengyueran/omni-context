import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

import {
  importGithubCapabilityPackage as defaultImportGithubCapabilityPackage,
} from "../../application/use-cases/import-github-capability-package.js";
import { formatImportReport } from "../../cli/format-import-report.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";

export interface RunImportGithubCommandDependencies {
  importGithubCapabilityPackage?: typeof defaultImportGithubCapabilityPackage;
  writeReportFile?: (filePath: string, report: ImportReport) => Promise<void>;
  writeStdout?: (output: string) => void;
}

export interface RunImportGithubCommandResult {
  report: ImportReport;
  output: string;
}

async function persistImportReport(
  filePath: string,
  report: ImportReport,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

/**
 * Parse `import github` flags, run the Phase 2 GitHub importer, and emit the
 * segmented report plus optional report-file handoff JSON.
 */
export async function runImportGithubCommand(
  argv: string[],
  dependencies: RunImportGithubCommandDependencies = {},
): Promise<RunImportGithubCommandResult> {
  const parsed = parseArgs({
    args: argv,
    options: {
      repo: {
        type: "string",
      },
      ref: {
        type: "string",
      },
      subpath: {
        type: "string",
      },
      output: {
        type: "string",
      },
    },
    strict: true,
    allowPositionals: false,
  });
  const repo = parsed.values.repo;

  if (!repo) {
    throw new Error("Missing required flag: --repo");
  }

  const importGithubCapabilityPackage =
    dependencies.importGithubCapabilityPackage ??
    defaultImportGithubCapabilityPackage;
  const report = await importGithubCapabilityPackage({
    repo,
    ref: parsed.values.ref,
    subpath: parsed.values.subpath,
  });
  const output = formatImportReport(report);

  dependencies.writeStdout?.(`${output}\n`);

  if (parsed.values.output) {
    const writeReportFile =
      dependencies.writeReportFile ?? persistImportReport;

    await writeReportFile(parsed.values.output, report);
  }

  return {
    report,
    output,
  };
}
