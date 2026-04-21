import type {
  ResolvedLockfile,
  TargetArtifactPlan,
  TargetId,
  TargetPlanningInput,
  TargetPlanningReport,
  TargetSupportExplanation,
} from "../../domain/contracts/index.js";

/**
 * Planner result returned by a single target adapter.
 */
export interface TargetPlannerResult {
  plans: TargetArtifactPlan[];
  supportExplanations: TargetSupportExplanation[];
}

/**
 * Target-specific planner function used by the shared orchestration layer.
 */
export type TargetPlanner = (
  input: TargetPlanningInput,
) => TargetPlannerResult | Promise<TargetPlannerResult>;

/**
 * Adapter registry consumed by the shared planning use case.
 */
export interface GenerateTargetPlansDependencies {
  planners: Partial<Record<TargetId, TargetPlanner>>;
}

/**
 * Serializable metadata required to build a stable planning report.
 */
export interface GenerateTargetPlansInput {
  planningInput: TargetPlanningInput;
  manifestDigest: string;
  generatedAt: string;
}

/**
 * Sort target artifact plans deterministically for stable snapshots and diffs.
 */
function sortPlans(plans: TargetArtifactPlan[]): TargetArtifactPlan[] {
  return [...plans].sort((left, right) => {
    const targetComparison = left.target.localeCompare(right.target);

    if (targetComparison !== 0) {
      return targetComparison;
    }

    const pathComparison = left.outputPath.localeCompare(right.outputPath);

    if (pathComparison !== 0) {
      return pathComparison;
    }

    return left.artifactId.localeCompare(right.artifactId);
  });
}

/**
 * Sort support explanations deterministically while preserving unsupported items.
 */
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

/**
 * Build a shared planning input from an already resolved lockfile snapshot.
 */
export function createTargetPlanningInputFromResolvedLockfile(
  lockfile: ResolvedLockfile,
  targetFilter: TargetId[] = [
    ...new Set(
      lockfile.resolvedGraph.flatMap((node) =>
        node.targets.map((target) => target.target),
      ),
    ),
  ],
): TargetPlanningInput {
  return {
    resolvedGraph: lockfile.resolvedGraph,
    effectiveConfig: lockfile.effectiveConfig,
    supportOutcomes: lockfile.supportOutcomes,
    ownershipClaims: lockfile.ownershipClaims,
    targetFilter,
  };
}

/**
 * Generate a deterministic planning report across all requested targets.
 */
export async function generateTargetPlans(
  { planningInput, manifestDigest, generatedAt }: GenerateTargetPlansInput,
  { planners }: GenerateTargetPlansDependencies,
): Promise<TargetPlanningReport> {
  const collectedPlans: TargetArtifactPlan[] = [];
  const collectedExplanations: TargetSupportExplanation[] = [];

  for (const target of planningInput.targetFilter) {
    const planner = planners[target];

    if (!planner) {
      continue;
    }

    const plannerResult = await planner(planningInput);

    collectedPlans.push(
      ...plannerResult.plans.filter((plan) => plan.target === target),
    );
    collectedExplanations.push(
      ...plannerResult.supportExplanations.filter(
        (explanation) => explanation.target === target,
      ),
    );
  }

  return {
    schemaVersion: 1,
    generatedAt,
    manifestDigest,
    targets: [...planningInput.targetFilter],
    plans: sortPlans(collectedPlans),
    supportExplanations: sortSupportExplanations(collectedExplanations),
  };
}
