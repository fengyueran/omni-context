import type { ArtifactNode, TargetId } from "./artifact-node.js";
import type { ScopeModel, ScopeName } from "./scope-model.js";
import type { SupportStatus } from "./support-status.js";

/**
 * Source reference for a capability package manifest.
 */
export interface CapabilitySource {
  provider: "local" | "github" | "registry" | "manual";
  ref: string;
}

/**
 * Dependency declared by a capability package.
 */
export interface CapabilityDependency {
  id: string;
  versionRange: string;
  optional?: boolean;
}

/**
 * Default enablement settings before explicit user overrides are applied.
 */
export interface CapabilityDefaults {
  enabled: boolean;
  scope: ScopeName;
  targets: Partial<Record<TargetId, boolean>>;
}

/**
 * Per-target compatibility summary for a capability package.
 */
export type CapabilityCompatibility = Partial<Record<TargetId, SupportStatus>>;

/**
 * User-visible capability package manifest and its declared artifacts.
 */
export interface CapabilityPackage {
  manifestVersion: 1;
  kind: "capability-package";
  id: string;
  version: string;
  displayName: string;
  description: string;
  source: CapabilitySource;
  artifacts: ArtifactNode[];
  dependencies: CapabilityDependency[];
  compatibility: CapabilityCompatibility;
  defaults: CapabilityDefaults;
  scope: ScopeModel;
}
