import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { formatTargetPlanReport } from "../../cli/format-target-plan-report.js";
import type { TargetPlanningReport } from "../../domain/contracts/index.js";
import { validateTargetArtifactPlan } from "../../domain/contracts/index.js";

export interface RunReportSupportCommandDependencies {
  readPlanningReportFile?: (filePath: string) => Promise<TargetPlanningReport>;
  writeStdout?: (output: string) => void;
}

export interface RunReportSupportCommandResult {
  planningReport: TargetPlanningReport;
  output: string;
}

async function readPlanningReportFile(
  filePath: string,
): Promise<TargetPlanningReport> {
  const fileContents = await readFile(filePath, "utf8");
  const parsed = JSON.parse(fileContents) as unknown;
  const validation = validateTargetArtifactPlan(parsed);

  if (!validation.valid) {
    throw new Error(
      `Invalid target planning report: ${validation.errors.join("; ")}`,
    );
  }

  return parsed as TargetPlanningReport;
}

/**
 * Read a persisted planning report and print a deterministic support summary.
 */
export async function runReportSupportCommand(
  argv: string[],
  dependencies: RunReportSupportCommandDependencies = {},
): Promise<RunReportSupportCommandResult> {
  const parsed = parseArgs({
    args: argv,
    options: {
      input: {
        type: "string",
      },
    },
    strict: true,
    allowPositionals: false,
  });
  const input = parsed.values.input;

  if (!input) {
    throw new Error("Missing required flag: --input");
  }

  const loadPlanningReport =
    dependencies.readPlanningReportFile ?? readPlanningReportFile;
  const planningReport = await loadPlanningReport(input);
  const output = formatTargetPlanReport(planningReport);

  dependencies.writeStdout?.(`${output}\n`);

  return {
    planningReport,
    output,
  };
}
