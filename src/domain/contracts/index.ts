export { contractFamilyVersion } from "./contract-bootstrap.js";
export * from "./source-snapshot.js";
export * from "./import-diagnostics.js";
export * from "./import-report.js";
export * from "./import-conflict.js";
export * from "./interactive-resolution.js";
export type {
  ArtifactKind,
  ArtifactNode,
  ArtifactProvenance,
  ArtifactTarget,
  TargetId,
} from "./artifact-node.js";
export { targetIds } from "./artifact-node.js";
export type {
  CapabilityCompatibility,
  CapabilityDefaults,
  CapabilityDependency,
  CapabilityPackage,
  CapabilitySource,
} from "./capability-package.js";
export type {
  ExplicitOverride,
  ScopeLayer,
  ScopeModel,
  ScopeName,
  ScopeProvenance,
} from "./scope-model.js";
export { supportStatuses } from "./support-status.js";
export type { SupportStatus } from "./support-status.js";
export type {
  EffectiveConfigEntry,
  EffectiveConfigView,
} from "./effective-config-view.js";
export { resolveEffectiveEntries } from "./effective-config-view.js";
export type {
  ResolutionDecision,
  ResolutionRisk,
} from "./resolution-decision.js";
export type { OwnershipClaim, ResolvedLockfile } from "./resolved-lockfile.js";
export { serializeResolvedLockfile } from "./resolved-lockfile.js";
export {
  managedInstallStatuses,
  managedInstallationStateSchemaVersion,
} from "./managed-installation-state.js";
export type {
  LastSuccessfulTransaction,
  ManagedArtifactRecord,
  ManagedInstallationRecord,
  ManagedInstallationState,
  ManagedInstallStatus,
} from "./managed-installation-state.js";
export {
  lifecycleDiagnosticSeverities,
  lifecycleTransactionActions,
  lifecycleTransactionSchemaVersion,
  lifecycleTransactionStatuses,
} from "./lifecycle-transaction.js";
export type {
  LifecycleBackupPointer,
  LifecycleDiagnostic,
  LifecycleDiagnosticSeverity,
  LifecycleTransaction,
  LifecycleTransactionAction,
  LifecycleTransactionRow,
  LifecycleTransactionStatus,
} from "./lifecycle-transaction.js";
export type { TargetPlanningInput } from "./target-planning-input.js";
export {
  targetPlanningSchemaVersion,
  targetRenderModes,
  targetSupportReasonCodes,
} from "./target-artifact-plan.js";
export type {
  TargetArtifactPlan,
  TargetPlanningReport,
  TargetRenderMode,
  TargetSupportExplanation,
  TargetSupportReasonCode,
} from "./target-artifact-plan.js";
export { validateImportReport } from "./validators/validate-import-report.js";
export { validateInteractiveResolutionDecision } from "./validators/validate-interactive-resolution-decision.js";
export { validateLifecycleTransaction } from "./validators/validate-lifecycle-transaction.js";
export { validateManagedInstallationState } from "./validators/validate-managed-installation-state.js";
export { validateTargetArtifactPlan } from "./validators/validate-target-artifact-plan.js";
