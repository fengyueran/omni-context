import type {
  TargetArtifactPlan,
  TargetPlanningReport,
  TargetSupportExplanation,
} from "../domain/contracts/index.js";

function sortSupportExplanations(
  explanations: TargetSupportExplanation[],
): TargetSupportExplanation[] {
  return [...explanations].sort((left, right) => {
    const targetComparison = left.target.localeCompare(right.target);

    if (targetComparison !== 0) {
      return targetComparison;
    }

    const statusComparison = left.supportStatus.localeCompare(
      right.supportStatus,
    );

    if (statusComparison !== 0) {
      return statusComparison;
    }

    return left.artifactId.localeCompare(right.artifactId);
  });
}

function planToExplanation(plan: TargetArtifactPlan): TargetSupportExplanation {
  return {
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
  };
}

function getSupportExplanations(
  report: TargetPlanningReport,
): TargetSupportExplanation[] {
  if (report.supportExplanations.length > 0) {
    return report.supportExplanations;
  }

  return report.plans.map((plan) => planToExplanation(plan));
}

/**
 * Render a deterministic human-readable support report from a planning JSON file.
 */
export function formatTargetPlanReport(report: TargetPlanningReport): string {
  const explanations = sortSupportExplanations(getSupportExplanations(report));
  const lines = [
    "Target Support Report",
    `targets=${report.targets.join(",")}`,
  ];

  for (const explanation of explanations) {
    lines.push(
      [
        `artifactId=${explanation.artifactId}`,
        `target=${explanation.target}`,
        `supportStatus=${explanation.supportStatus}`,
        `reason=${explanation.reason}`,
        `plannedPaths=${explanation.plannedPaths.join(",") || "none"}`,
        `ownershipMode=${explanation.ownershipMode}`,
      ].join(" "),
    );
  }

  return lines.join("\n");
}
