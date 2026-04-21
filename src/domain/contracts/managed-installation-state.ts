import type { TargetId } from "./artifact-node.js";
import type { OwnershipClaim } from "./resolved-lockfile.js";
import type { ScopeName } from "./scope-model.js";
import type { TargetSupportReasonCode } from "./target-artifact-plan.js";

/**
 * Stable schema version for persisted managed installation state.
 */
export const managedInstallationStateSchemaVersion = 1 as const;

/**
 * High-level lifecycle status visible in `list installed` and doctor flows.
 */
export const managedInstallStatuses = [
  "planned",
  "installed",
  "drifted",
  "failed",
] as const;

/**
 * Install status recorded for a managed module snapshot.
 */
export type ManagedInstallStatus = (typeof managedInstallStatuses)[number];

/**
 * Metadata for the last successfully applied transaction.
 */
export interface LastSuccessfulTransaction {
  transactionId: string;
  appliedAt: string;
  planningDigest: string;
  scope: ScopeName;
  targets: TargetId[];
}

/**
 * Module-level status view persisted by the lifecycle state store.
 */
export interface ManagedInstallationRecord {
  moduleId: string;
  sourceRef: string;
  versionDigest: string;
  scope: ScopeName;
  targets: TargetId[];
  status: ManagedInstallStatus;
  planningDigest: string;
  installedArtifacts: string[];
}

/**
 * Path-level managed artifact snapshot used for preview, uninstall, and repair.
 */
export interface ManagedArtifactRecord {
  artifactId: string;
  target: TargetId;
  scope: ScopeName;
  outputPath: string;
  artifactType: string;
  ownershipMode: OwnershipClaim["mode"];
  deleteOnUninstall: boolean;
  reasonCode: TargetSupportReasonCode;
  selectedSource: string;
  inputArtifacts: string[];
  lastAppliedTransactionId: string;
}

/**
 * Persisted managed installation state shared by install, sync, rollback, and doctor.
 */
export interface ManagedInstallationState {
  schemaVersion: typeof managedInstallationStateSchemaVersion;
  updatedAt: string;
  manifestDigest: string;
  sourceDigest: string;
  appliedPlanningDigest: string;
  installations: ManagedInstallationRecord[];
  managedArtifacts: ManagedArtifactRecord[];
  lastSuccessfulTransaction: LastSuccessfulTransaction | null;
}
