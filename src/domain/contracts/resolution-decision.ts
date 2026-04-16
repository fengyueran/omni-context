import type { TargetId } from "./artifact-node.js";
import type { ScopeName } from "./scope-model.js";
import type { SupportStatus } from "./support-status.js";

/**
 * Risk level produced by canonical resolution before adapter execution.
 */
export type ResolutionRisk = "none" | "warning" | "hard-fail";

/**
 * Explains why a specific artifact/target pair resolved to a concrete outcome.
 */
export interface ResolutionDecision {
  artifactId: string;
  target: TargetId;
  scopeChain: ScopeName[];
  selectedSource: string;
  overriddenBy: string[];
  status: SupportStatus;
  risk: ResolutionRisk;
}
