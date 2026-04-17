import type { ArtifactNode } from "./artifact-node.js";
import type { EffectiveConfigView } from "./effective-config-view.js";
import type { ResolutionDecision } from "./resolution-decision.js";

/**
 * Ownership claim recorded in the resolved snapshot for future apply/rollback work.
 */
export interface OwnershipClaim {
  path: string;
  owner: "omni-context";
  mode: "authoritative-state" | "generated-artifact" | "user-owned-overlay";
  deleteOnUninstall: boolean;
}

/**
 * Strictly reproducible resolution snapshot produced from canonical manifests.
 */
export interface ResolvedLockfile {
  schemaVersion: 1;
  generatedAt: string;
  manifestDigest: string;
  resolverVersion: string;
  resolvedGraph: ArtifactNode[];
  effectiveConfig: EffectiveConfigView[];
  supportOutcomes: ResolutionDecision[];
  ownershipClaims: OwnershipClaim[];
}

/**
 * Serialize a resolved lockfile snapshot for deterministic comparisons.
 */
export function serializeResolvedLockfile(lockfile: ResolvedLockfile): string {
  return JSON.stringify(lockfile, null, 2);
}
