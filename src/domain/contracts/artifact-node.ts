import type { SupportStatus } from "./support-status.js";

/**
 * Supported target tools in Omni Context v1.
 */
export const targetIds = ["codex-cli", "cursor", "claude-code"] as const;

/**
 * Canonical target identifier used by contracts and schemas.
 */
export type TargetId = (typeof targetIds)[number];

/**
 * Artifact categories emitted from a capability package.
 */
export type ArtifactKind =
  | "skill"
  | "agent"
  | "rule"
  | "instruction"
  | "mcp-server"
  | "command"
  | "template"
  | "doc";

/**
 * Provenance attached to imported or generated canonical nodes.
 */
export interface ArtifactProvenance {
  sourceProvider: string;
  sourceRef: string;
  importedFrom?: string;
}

/**
 * Per-target support record for a canonical artifact node.
 */
export interface ArtifactTarget {
  target: TargetId;
  supportStatus: SupportStatus;
  failurePolicy?: "warn" | "hard-fail";
}

/**
 * Internal artifact graph node derived from a capability package.
 */
export interface ArtifactNode {
  id: string;
  kind: ArtifactKind;
  targets: ArtifactTarget[];
  payload: Record<string, unknown>;
  provenance: ArtifactProvenance;
}
