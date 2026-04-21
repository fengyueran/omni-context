import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import {
  type DetectAndRecommendImportConflictsResult,
  type ResolveImportConflictsInput,
  type ResolveImportConflictsResult,
  detectAndRecommendImportConflicts as defaultDetectAndRecommendImportConflicts,
  resolveImportConflicts as defaultResolveImportConflicts,
} from "../../application/use-cases/resolve-import-conflicts.js";
import { promptForConflictResolution as defaultPromptForConflictResolution } from "../../cli/prompt-for-conflict-resolution.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";
import { validateImportReport } from "../../domain/contracts/validators/validate-import-report.js";

interface ConflictExplanationEntry {
  artifactId: string;
  overriddenBy: string[];
  chosenAction?: string;
  reason?: string;
  [key: string]: unknown;
}

const sourceLabel = "selectedSource";

export interface RunResolveConflictsCommandDependencies {
  readReportFile?: (filePath: string) => Promise<ImportReport>;
  detectAndRecommendImportConflicts?: (
    report: ImportReport,
  ) => Promise<DetectAndRecommendImportConflictsResult>;
  promptForConflictResolution?: typeof defaultPromptForConflictResolution;
  resolveImportConflicts?: (
    input: ResolveImportConflictsInput,
  ) => Promise<ResolveImportConflictsResult>;
  writeStdout?: (output: string) => void;
}

export interface RunResolveConflictsCommandResult {
  report: ImportReport;
  userDecisions: Awaited<ReturnType<typeof defaultPromptForConflictResolution>>;
  result: ResolveImportConflictsResult;
  output: string;
}

async function readImportReportFile(filePath: string): Promise<ImportReport> {
  const fileContents = await readFile(filePath, "utf8");
  const parsed = JSON.parse(fileContents) as unknown;
  const validation = validateImportReport(parsed);

  if (!validation.valid) {
    throw new Error(`Invalid import report: ${validation.errors.join("; ")}`);
  }

  return parsed as ImportReport;
}

function formatExplanationOutput(result: ResolveImportConflictsResult): string {
  const lines = [
    "Resolved Conflicts",
    `count=${result.effectiveConfig.entries.length}`,
  ];

  for (const entry of result.effectiveConfig
    .entries as unknown as Array<ConflictExplanationEntry>) {
    const sourceValue = String(entry[sourceLabel] ?? "unknown");

    lines.push(
      [
        `artifactId=${entry.artifactId}`,
        `${sourceLabel}=${sourceValue}`,
        `overriddenBy=${entry.overriddenBy.join(",") || "none"}`,
        `chosenAction=${entry.chosenAction ?? "unknown"}`,
        `reason=${entry.reason ?? "none"}`,
      ].join(" "),
    );
  }

  return lines.join("\n");
}

/**
 * Parse `resolve conflicts` flags, load a persisted Phase 2 report, detect
 * conflicts before prompting, then apply the prompt handoff through the single
 * resolution use-case path.
 */
export async function runResolveConflictsCommand(
  argv: string[],
  dependencies: RunResolveConflictsCommandDependencies = {},
): Promise<RunResolveConflictsCommandResult> {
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

  const loadReport = dependencies.readReportFile ?? readImportReportFile;
  const detectAndRecommendImportConflicts =
    dependencies.detectAndRecommendImportConflicts ??
    defaultDetectAndRecommendImportConflicts;
  const promptForConflictResolution =
    dependencies.promptForConflictResolution ??
    defaultPromptForConflictResolution;
  const resolveImportConflicts =
    dependencies.resolveImportConflicts ?? defaultResolveImportConflicts;
  const report = await loadReport(input);
  const { conflicts } = await detectAndRecommendImportConflicts(report);
  const userDecisions = await promptForConflictResolution(conflicts);
  const result = await resolveImportConflicts({ report, userDecisions });
  const output = formatExplanationOutput(result);

  dependencies.writeStdout?.(`${output}\n`);

  return {
    report,
    userDecisions,
    result,
    output,
  };
}
