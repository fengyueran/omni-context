import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

import {
  importLocalCapabilityPackage as defaultImportLocalCapabilityPackage,
} from "../../application/use-cases/import-local-capability-package.js";
import { formatImportReport } from "../../cli/format-import-report.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";

export interface RunImportLocalCommandDependencies {
  importLocalCapabilityPackage?: typeof defaultImportLocalCapabilityPackage;
  writeReportFile?: (filePath: string, report: ImportReport) => Promise<void>;
  writeStdout?: (output: string) => void;
}

export interface RunImportLocalCommandResult {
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
 * Parse `import local` flags, run the Phase 2 local importer, and emit the
 * segmented report plus optional report-file handoff JSON.
 */
export async function runImportLocalCommand(
  argv: string[],
  dependencies: RunImportLocalCommandDependencies = {},
): Promise<RunImportLocalCommandResult> {
  const parsed = parseArgs({
    args: argv,
    options: {
      path: {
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
  const path = parsed.values.path;

  if (!path) {
    throw new Error("Missing required flag: --path");
  }

  const importLocalCapabilityPackage =
    dependencies.importLocalCapabilityPackage ??
    defaultImportLocalCapabilityPackage;
  const report = await importLocalCapabilityPackage({
    ref: path,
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
