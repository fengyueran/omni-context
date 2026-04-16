import type { TargetId } from "./artifact-node.js";

/**
 * Supported configuration scopes in Omni Context.
 */
export type ScopeName = "global" | "project";

/**
 * Source metadata for scope defaults and explicit override decisions.
 */
export interface ScopeProvenance {
  sourceProvider: string;
  sourceRef: string;
}

/**
 * Explicit user override applied on top of module defaults.
 */
export interface ExplicitOverride {
  key: string;
  value: unknown;
  provenance: ScopeProvenance;
}

/**
 * Scope layer after target filtering but before effective config rendering.
 */
export interface ScopeLayer {
  scope: ScopeName;
  enabled: boolean;
  targets: Partial<Record<TargetId, boolean>>;
  overrides: ExplicitOverride[];
  provenance: ScopeProvenance;
}

/**
 * Target-first scope resolution model used by the resolver.
 */
export interface ScopeModel {
  targetFilter: TargetId[];
  precedence: ["global", "project"];
  layers: ScopeLayer[];
}
