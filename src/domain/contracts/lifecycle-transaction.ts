import type { TargetId } from "./artifact-node.js";
import type { ScopeName } from "./scope-model.js";
import type { OwnershipClaim } from "./resolved-lockfile.js";
import type { TargetSupportReasonCode } from "./target-artifact-plan.js";

/**
 * Stable schema version for lifecycle transaction previews and apply records.
 */
export const lifecycleTransactionSchemaVersion = 1 as const;

/**
 * Deterministic diff actions emitted by the shared preview builder.
 */
export const lifecycleTransactionActions = [
  "create",
  "update",
  "delete",
  "keep",
] as const;

/**
 * Persisted status for a lifecycle transaction.
 */
export const lifecycleTransactionStatuses = [
  "preview",
  "applied",
  "rolled-back",
  "failed",
] as const;

/**
 * Diagnostics severity shared by preview, apply, repair, and doctor.
 */
export const lifecycleDiagnosticSeverities = [
  "info",
  "warning",
  "error",
] as const;

/**
 * Diff action for a managed path row.
 */
export type LifecycleTransactionAction =
  (typeof lifecycleTransactionActions)[number];

/**
 * Final status for a lifecycle transaction record.
 */
export type LifecycleTransactionStatus =
  (typeof lifecycleTransactionStatuses)[number];

/**
 * Severity for a lifecycle diagnostic entry.
 */
export type LifecycleDiagnosticSeverity =
  (typeof lifecycleDiagnosticSeverities)[number];

/**
 * Path-level diff row derived from a desired target plan and prior managed state.
 */
export interface LifecycleTransactionRow {
  artifactId: string;
  target: TargetId;
  scope: ScopeName;
  action: LifecycleTransactionAction;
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
 * Snapshot pointer used by rollback-capable lifecycle commands.
 */
export interface LifecycleBackupPointer {
  path: string;
  snapshotPath: string;
  checksum?: string;
}

/**
 * Machine-readable explanation emitted alongside previews and apply attempts.
 */
export interface LifecycleDiagnostic {
  severity: LifecycleDiagnosticSeverity;
  code: string;
  message: string;
  path?: string;
  artifactId?: string;
  target?: TargetId;
}

/**
 * Serializable preview/apply/rollback record shared across lifecycle commands.
 */
export interface LifecycleTransaction {
  schemaVersion: typeof lifecycleTransactionSchemaVersion;
  transactionId: string;
  createdAt: string;
  planningDigest: string;
  scope: ScopeName;
  targets: TargetId[];
  rows: LifecycleTransactionRow[];
  touchedPaths: string[];
  backupPointers: LifecycleBackupPointer[];
  status: LifecycleTransactionStatus;
  diagnostics: LifecycleDiagnostic[];
  previousTransactionId?: string;
}
