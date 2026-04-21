import type { ArtifactNode, TargetId } from "./artifact-node.js";
import type { EffectiveConfigView } from "./effective-config-view.js";
import type { ResolutionDecision } from "./resolution-decision.js";
import type { OwnershipClaim } from "./resolved-lockfile.js";

/**
 * Shared, target-agnostic planning input derived from canonical resolution.
 */
export interface TargetPlanningInput {
  resolvedGraph: ArtifactNode[];
  effectiveConfig: EffectiveConfigView[];
  supportOutcomes: ResolutionDecision[];
  ownershipClaims: OwnershipClaim[];
  targetFilter: TargetId[];
}
