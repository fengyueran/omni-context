import type { ArtifactKind, TargetId } from "./artifact-node.js";
import type { OwnershipClaim } from "./resolved-lockfile.js";
import type { SupportStatus } from "./support-status.js";

/**
 * Stable schema version for inspectable target planning reports.
 */
export const targetPlanningSchemaVersion = 1 as const;

/**
 * Render mode explains how a target artifact would be materialized.
 */
export const targetRenderModes = [
  "native-passthrough",
  "translated-file",
  "aggregated-overlay",
  "unrenderable",
] as const;

/**
 * Deterministic reason codes used by support explanations and planning output.
 */
export const targetSupportReasonCodes = [
  "native-artifact-passthrough",
  "mcp-entry-rendered-into-shared-config",
  "project-trust-required",
  "cursor-root-agents-is-unscoped",
  "cursor-rules-primary-surface",
  "skill-scripts-not-portable-to-cursor",
  "mcp-entry-rendered-into-json",
  "aggregated-rule-overlay",
  "no-native-surface-for-command",
  "no-portable-surface-for-agent",
  "unsupported-target-artifact",
] as const;

/**
 * Render mode for a planned artifact.
 */
export type TargetRenderMode = (typeof targetRenderModes)[number];

/**
 * Machine-readable support explanation code.
 */
export type TargetSupportReasonCode = (typeof targetSupportReasonCodes)[number];

/**
 * Deterministic planning output for a single artifact-target pair.
 */
export interface TargetArtifactPlan {
  artifactId: string;
  artifactKind: ArtifactKind;
  target: TargetId;
  supportStatus: SupportStatus;
  renderMode: TargetRenderMode;
  outputPath: string;
  artifactType: string;
  ownershipMode: OwnershipClaim["mode"];
  deleteOnUninstall: boolean;
  reasonCode: TargetSupportReasonCode;
  reason: string;
  selectedSource: string;
  inputArtifacts: string[];
}

/**
 * Shared explanation record preserved for reporting even when rendering fails.
 */
export interface TargetSupportExplanation {
  artifactId: string;
  artifactKind: ArtifactKind;
  target: TargetId;
  supportStatus: SupportStatus;
  renderMode: TargetRenderMode;
  reasonCode: TargetSupportReasonCode;
  reason: string;
  plannedPaths: string[];
  ownershipMode: OwnershipClaim["mode"];
  selectedSource: string;
  inputArtifacts: string[];
}

/**
 * Serialized report produced by the shared planning layer.
 */
export interface TargetPlanningReport {
  schemaVersion: typeof targetPlanningSchemaVersion;
  generatedAt: string;
  manifestDigest: string;
  targets: TargetId[];
  plans: TargetArtifactPlan[];
  supportExplanations: TargetSupportExplanation[];
}
