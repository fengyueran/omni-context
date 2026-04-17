/**
 * Allowed interactive actions when resolving Phase 2 import conflicts.
 */
export const interactiveResolutionActions = [
  "skip",
  "rename",
  "override",
] as const;

/**
 * Canonical action union accepted by the resolution engine.
 */
export type InteractiveResolutionAction =
  (typeof interactiveResolutionActions)[number];

/**
 * Shared fields attached to every interactive conflict decision.
 */
export interface InteractiveResolutionDecisionBase {
  conflictKey: string;
  action: InteractiveResolutionAction;
  reason?: string;
}

/**
 * Decision that drops a candidate from the final resolved output.
 */
export interface InteractiveResolutionSkipDecision
  extends InteractiveResolutionDecisionBase {
  action: "skip";
  artifactId: string;
  source: string;
}

/**
 * Decision that records an alias instead of rewriting the original artifact ID.
 */
export interface InteractiveResolutionRenameDecision
  extends InteractiveResolutionDecisionBase {
  action: "rename";
  originalArtifactId: string;
  finalArtifactId: string;
}

/**
 * Decision that keeps one source and marks the competing sources as overridden.
 */
export interface InteractiveResolutionOverrideDecision
  extends InteractiveResolutionDecisionBase {
  action: "override";
  selectedSource: string;
  overriddenSources: string[];
}

/**
 * User decision payload accepted by resolveImportConflicts({ report, userDecisions }).
 */
export type InteractiveResolutionDecision =
  | InteractiveResolutionSkipDecision
  | InteractiveResolutionRenameDecision
  | InteractiveResolutionOverrideDecision;
