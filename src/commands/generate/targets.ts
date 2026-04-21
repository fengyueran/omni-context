import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

import {
  type GenerateTargetPlansDependencies,
  type GenerateTargetPlansInput,
  generateTargetPlans as defaultGenerateTargetPlans,
} from "../../application/use-cases/generate-target-plans.js";
import {
  type ResolveImportConflictsInput,
  type ResolveImportConflictsResult,
  resolveImportConflicts as defaultResolveImportConflicts,
} from "../../application/use-cases/resolve-import-conflicts.js";
import type {
  CapabilityPackage,
  EffectiveConfigView,
  ImportReport,
  InteractiveResolutionDecision,
  ResolutionDecision,
  ResolutionRisk,
  TargetArtifactPlan,
  TargetId,
  TargetPlanningInput,
  TargetPlanningReport,
  TargetSupportExplanation,
} from "../../domain/contracts/index.js";
import {
  validateImportReport,
  validateInteractiveResolutionDecision,
  validateTargetArtifactPlan,
} from "../../domain/contracts/index.js";
import { planCodexArtifacts } from "../../target-adapters/codex-cli/index.js";
import { planCursorArtifacts } from "../../target-adapters/cursor/index.js";

const planningTargets = ["codex-cli", "cursor"] as const;

type PlanningTarget = (typeof planningTargets)[number];
type CommandTarget = PlanningTarget | "all";

export interface RunGenerateTargetsCommandDependencies {
  readReportFile?: (filePath: string) => Promise<ImportReport>;
  readDecisionsFile?: (
    filePath: string,
  ) => Promise<InteractiveResolutionDecision[]>;
  resolveImportConflicts?: (
    input: ResolveImportConflictsInput,
  ) => Promise<ResolveImportConflictsResult>;
  generateTargetPlans?: (
    input: GenerateTargetPlansInput,
    dependencies: GenerateTargetPlansDependencies,
  ) => Promise<TargetPlanningReport>;
  writePlanningReportFile?: (
    filePath: string,
    report: TargetPlanningReport,
  ) => Promise<void>;
  writeStdout?: (output: string) => void;
  now?: () => Date;
}

export interface RunGenerateTargetsCommandResult {
  report: ImportReport;
  userDecisions: InteractiveResolutionDecision[];
  planningReport: TargetPlanningReport;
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

async function readDecisionsFile(
  filePath: string,
): Promise<InteractiveResolutionDecision[]> {
  const fileContents = await readFile(filePath, "utf8");
  const parsed = JSON.parse(fileContents) as unknown;

  if (!Array.isArray(parsed)) {
    throw new Error("Invalid decisions file: expected an array");
  }

  for (const entry of parsed) {
    const validation = validateInteractiveResolutionDecision(entry);

    if (!validation.valid) {
      throw new Error(
        `Invalid decisions file entry: ${validation.errors.join("; ")}`,
      );
    }
  }

  return parsed as InteractiveResolutionDecision[];
}

async function persistPlanningReport(
  filePath: string,
  report: TargetPlanningReport,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

function toRisk(status: ResolutionDecision["status"]): ResolutionRisk {
  if (status === "unsupported") {
    return "hard-fail";
  }

  if (status === "translated" || status === "degraded") {
    return "warning";
  }

  return "none";
}

function collectArtifacts(
  report: ImportReport,
): ImportReport["packages"][number]["artifacts"] {
  return report.packages.flatMap(
    (capabilityPackage) => capabilityPackage.artifacts,
  );
}

function getPackageTargets(capabilityPackage: CapabilityPackage): TargetId[] {
  const collectedTargets = new Set<TargetId>();

  for (const target of capabilityPackage.scope.targetFilter) {
    collectedTargets.add(target);
  }

  for (const target of Object.keys(
    capabilityPackage.defaults.targets,
  ) as TargetId[]) {
    collectedTargets.add(target);
  }

  return [...collectedTargets];
}

function buildEffectiveConfigFromReport(
  report: ImportReport,
): EffectiveConfigView[] {
  const groupedEntries = new Map<TargetId, EffectiveConfigView["entries"]>();

  for (const capabilityPackage of report.packages) {
    for (const target of getPackageTargets(capabilityPackage)) {
      const entries = groupedEntries.get(target) ?? [];

      entries.push({
        artifactId: capabilityPackage.id,
        target,
        scope: capabilityPackage.defaults.scope,
        key: `targets.${target}`,
        value: capabilityPackage.defaults.targets[target] ?? false,
        selectedSource: "module-default",
        overriddenBy: [],
        status: capabilityPackage.compatibility[target] ?? "unsupported",
        effective: true,
        origin: {
          sourceProvider: "module-default",
          sourceRef: `${capabilityPackage.id}@${capabilityPackage.version}`,
        },
      });
      groupedEntries.set(target, entries);
    }
  }

  return [...groupedEntries.entries()].map(([target, entries]) => ({
    generatedAt: report.generatedAt,
    target,
    entries,
  }));
}

function buildSupportOutcomesFromReport(
  report: ImportReport,
): ResolutionDecision[] {
  return collectArtifacts(report).flatMap((artifact) =>
    artifact.targets.map((targetRecord) => ({
      artifactId: artifact.id,
      target: targetRecord.target,
      scopeChain: ["global", "project"],
      selectedSource: `${artifact.provenance.sourceProvider}:${artifact.provenance.sourceRef}`,
      overriddenBy: [],
      status: targetRecord.supportStatus,
      risk: toRisk(targetRecord.supportStatus),
    })),
  );
}

function buildSupportExplanations(
  plans: TargetArtifactPlan[],
): TargetSupportExplanation[] {
  return plans.map((plan) => ({
    artifactId: plan.artifactId,
    artifactKind: plan.artifactKind,
    target: plan.target,
    supportStatus: plan.supportStatus,
    renderMode: plan.renderMode,
    reasonCode: plan.reasonCode,
    reason: plan.reason,
    plannedPaths: [plan.outputPath],
    ownershipMode: plan.ownershipMode,
    selectedSource: plan.selectedSource,
    inputArtifacts: plan.inputArtifacts,
  }));
}

function filterArtifactsByTarget(
  input: TargetPlanningInput,
  target: PlanningTarget,
) {
  return input.resolvedGraph.filter((artifact) =>
    artifact.targets.some((candidate) => candidate.target === target),
  );
}

function hasProjectScopedCodexConfig(input: TargetPlanningInput): boolean {
  return input.effectiveConfig.some(
    (view) =>
      view.target === "codex-cli" &&
      view.entries.some((entry) => entry.scope === "project"),
  );
}

function createPlanningInput(
  report: ImportReport,
  resolvedConflicts?: ResolveImportConflictsResult,
): TargetPlanningInput {
  return {
    resolvedGraph: collectArtifacts(report),
    effectiveConfig:
      resolvedConflicts === undefined
        ? buildEffectiveConfigFromReport(report)
        : [resolvedConflicts.effectiveConfig],
    supportOutcomes:
      resolvedConflicts === undefined
        ? buildSupportOutcomesFromReport(report)
        : resolvedConflicts.decisions,
    ownershipClaims: [],
    targetFilter: [],
  };
}

function resolveTargetFilter(
  target: CommandTarget | undefined,
): PlanningTarget[] {
  if (target === undefined || target === "all") {
    return [...planningTargets];
  }

  return [target];
}

function createPlannerDependencies(
  planningInput: TargetPlanningInput,
): GenerateTargetPlansDependencies {
  return {
    planners: {
      "codex-cli": () => {
        const plans = planCodexArtifacts(
          filterArtifactsByTarget(planningInput, "codex-cli"),
          {
            trustRequired: hasProjectScopedCodexConfig(planningInput),
          },
        );

        return {
          plans,
          supportExplanations: buildSupportExplanations(plans),
        };
      },
      cursor: () => {
        const plans = planCursorArtifacts(
          filterArtifactsByTarget(planningInput, "cursor"),
        );

        return {
          plans,
          supportExplanations: buildSupportExplanations(plans),
        };
      },
    },
  };
}

function validatePlanningReport(report: TargetPlanningReport): void {
  const validation = validateTargetArtifactPlan(report);

  if (!validation.valid) {
    throw new Error(
      `Generated target planning report is invalid: ${validation.errors.join("; ")}`,
    );
  }
}

/**
 * Read a Phase 2 report handoff, optionally apply conflict decisions, then emit
 * a deterministic Phase 3 planning report for Codex CLI and/or Cursor.
 */
export async function runGenerateTargetsCommand(
  argv: string[],
  dependencies: RunGenerateTargetsCommandDependencies = {},
): Promise<RunGenerateTargetsCommandResult> {
  const parsed = parseArgs({
    args: argv,
    options: {
      input: {
        type: "string",
      },
      decisions: {
        type: "string",
      },
      target: {
        type: "string",
      },
      output: {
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

  const target = parsed.values.target as CommandTarget | undefined;

  if (
    target !== undefined &&
    target !== "all" &&
    target !== "codex-cli" &&
    target !== "cursor"
  ) {
    throw new Error("Invalid --target value. Allowed: codex-cli, cursor, all");
  }

  const loadReport = dependencies.readReportFile ?? readImportReportFile;
  const loadDecisions = dependencies.readDecisionsFile ?? readDecisionsFile;
  const resolveImportConflicts =
    dependencies.resolveImportConflicts ?? defaultResolveImportConflicts;
  const generateTargetPlans =
    dependencies.generateTargetPlans ?? defaultGenerateTargetPlans;
  const writePlanningReportFile =
    dependencies.writePlanningReportFile ?? persistPlanningReport;
  const now = dependencies.now ?? (() => new Date());
  const report = await loadReport(input);
  const userDecisions = parsed.values.decisions
    ? await loadDecisions(parsed.values.decisions)
    : [];
  const resolvedConflicts =
    userDecisions.length > 0
      ? await resolveImportConflicts({ report, userDecisions })
      : undefined;
  const planningInput = createPlanningInput(report, resolvedConflicts);

  planningInput.targetFilter = resolveTargetFilter(target);

  const planningReport = await generateTargetPlans(
    {
      planningInput,
      manifestDigest: report.provenance.sourceFingerprint,
      generatedAt: now().toISOString(),
    },
    createPlannerDependencies(planningInput),
  );

  validatePlanningReport(planningReport);

  const output = JSON.stringify(planningReport, null, 2);

  if (parsed.values.output) {
    await writePlanningReportFile(parsed.values.output, planningReport);
  } else {
    dependencies.writeStdout?.(`${output}\n`);
  }

  return {
    report,
    userDecisions,
    planningReport,
    output,
  };
}
