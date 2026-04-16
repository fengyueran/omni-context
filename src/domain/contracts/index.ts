export { contractFamilyVersion } from "./contract-bootstrap.js";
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
