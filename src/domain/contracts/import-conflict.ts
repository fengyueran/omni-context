import type { TargetId } from "./artifact-node.js";
import type { ResolutionRisk } from "./resolution-decision.js";
import type { SupportStatus } from "./support-status.js";
import type { InteractiveResolutionAction } from "./interactive-resolution.js";

/**
 * Supported import conflict kinds detected before target writes begin.
 */
export const importConflictTypes = [
  "name",
  "path",
  "version",
  "target-support",
] as const;

/**
 * Canonical import conflict discriminator used across Phase 2.
 */
export type ImportConflictType = (typeof importConflictTypes)[number];

/**
 * Candidate involved in a detected import conflict with preserved provenance facts.
 */
export interface ImportConflictCandidate {
  artifactId: string;
  source: string;
  packageId?: string;
  target?: TargetId;
  path?: string;
  versionRange?: string;
  supportStatus?: SupportStatus;
}

/**
 * Conflict fact produced from import diagnostics before user decisions are applied.
 */
export interface ImportConflict {
  conflictKey: string;
  type: ImportConflictType;
  severity: ResolutionRisk;
  message: string;
  candidates: ImportConflictCandidate[];
  recommendedAction?: InteractiveResolutionAction;
  target?: TargetId;
  path?: string;
  metadata?: Record<string, unknown>;
}
