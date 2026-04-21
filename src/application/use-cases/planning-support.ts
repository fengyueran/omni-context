import type {
  ArtifactNode,
  CapabilityPackage,
  EffectiveConfigView,
  ImportReport,
  ResolutionDecision,
  ResolutionRisk,
  TargetArtifactPlan,
  TargetId,
  TargetPlanningInput,
  TargetSupportExplanation,
} from "../../domain/contracts/index.js";
import { planCodexArtifacts } from "../../target-adapters/codex-cli/index.js";
import { planCursorArtifacts } from "../../target-adapters/cursor/index.js";
import type { GenerateTargetPlansDependencies } from "./generate-target-plans.js";

function toRisk(status: ResolutionDecision["status"]): ResolutionRisk {
  if (status === "unsupported") {
    return "hard-fail";
  }

  if (status === "translated" || status === "degraded") {
    return "warning";
  }

  return "none";
}

export function collectArtifacts(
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

export function buildEffectiveConfigFromReport(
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

export function buildSupportOutcomesFromReport(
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

export function buildSupportExplanations(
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
  target: "codex-cli" | "cursor",
): ArtifactNode[] {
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

export function createPlanningInputFromImportReports(input: {
  reports: ImportReport[];
  targetFilter: TargetId[];
}): TargetPlanningInput {
  const syntheticReport: ImportReport = {
    reportVersion: 1,
    generatedAt:
      input.reports[0]?.generatedAt ??
      new Date("2026-04-21T00:00:00.000Z").toISOString(),
    provenance: {
      reportId: "synthetic-lifecycle-rebuild",
      contractFamilyVersion: "phase-2",
      importer: "lifecycle-rebuild",
      sourceFingerprint: input.reports
        .map((report) => report.provenance.sourceFingerprint)
        .join("::"),
    },
    source: input.reports[0]?.source ?? {
      snapshot: {
        provider: "local",
        ref: "synthetic",
        resolvedRef: "synthetic",
        fetchedAt: new Date("2026-04-21T00:00:00.000Z").toISOString(),
        metadata: {},
        entries: [],
      },
      totalEntries: 0,
      fileEntries: 0,
      directoryEntries: 0,
      textEntries: 0,
      binaryEntries: 0,
    },
    recognition: {
      mapped: {
        count: 0,
        items: [],
      },
      partial: {
        count: 0,
        items: [],
      },
      unmapped: {
        count: 0,
        items: [],
      },
      skipped: {
        count: 0,
        items: [],
      },
    },
    schema: {
      valid: true,
      checkedPackages: input.reports.reduce(
        (total, report) => total + report.packages.length,
        0,
      ),
      errors: [],
    },
    conflicts: {
      count: 0,
      items: [],
    },
    packages: input.reports.flatMap((report) => report.packages),
  };

  return {
    resolvedGraph: collectArtifacts(syntheticReport),
    effectiveConfig: buildEffectiveConfigFromReport(syntheticReport),
    supportOutcomes: buildSupportOutcomesFromReport(syntheticReport),
    ownershipClaims: [],
    targetFilter: input.targetFilter,
  };
}

export function createPlannerDependencies(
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
