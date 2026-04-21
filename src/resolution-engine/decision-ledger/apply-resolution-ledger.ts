import type { TargetId } from "../../domain/contracts/artifact-node.js";
import type {
  ImportConflict,
  ImportConflictType,
} from "../../domain/contracts/import-conflict.js";
import type { InteractiveResolutionDecision } from "../../domain/contracts/interactive-resolution.js";
import type {
  ResolutionDecision,
  ResolutionRisk,
} from "../../domain/contracts/resolution-decision.js";
import type { SupportStatus } from "../../domain/contracts/support-status.js";

interface ResolutionLedgerEntryBase {
  conflictKey: string;
  conflictType: ImportConflictType;
  action: InteractiveResolutionDecision["action"];
  reason: string;
  target: TargetId;
}

export interface RenameResolutionLedgerEntry extends ResolutionLedgerEntryBase {
  action: "rename";
  originalArtifactId: string;
  finalArtifactId: string;
  source: string;
}

export interface SkipResolutionLedgerEntry extends ResolutionLedgerEntryBase {
  action: "skip";
  artifactId: string;
  source: string;
  selectedSource: string;
}

export interface OverrideResolutionLedgerEntry
  extends ResolutionLedgerEntryBase {
  action: "override";
  artifactId: string;
  selectedSource: string;
  overriddenSources: string[];
}

export type ResolutionLedgerEntry =
  | RenameResolutionLedgerEntry
  | SkipResolutionLedgerEntry
  | OverrideResolutionLedgerEntry;

export interface ApplyResolutionLedgerInput {
  conflicts: ImportConflict[];
  userDecisions: InteractiveResolutionDecision[];
}

export interface ApplyResolutionLedgerResult {
  decisions: ResolutionDecision[];
  ledger: ResolutionLedgerEntry[];
}

function getConflict(
  conflictsByKey: Map<string, ImportConflict>,
  conflictKey: string,
): ImportConflict {
  const conflict = conflictsByKey.get(conflictKey);

  if (!conflict) {
    throw new Error(`Unknown conflictKey=${conflictKey}`);
  }

  return conflict;
}

function getConflictTarget(conflict: ImportConflict): TargetId {
  const candidateTarget = conflict.candidates.find((candidate) => {
    return candidate.target !== undefined;
  })?.target;

  return conflict.target ?? candidateTarget ?? "codex-cli";
}

function getConflictStatus(conflict: ImportConflict): SupportStatus {
  return (
    conflict.candidates.find((candidate) => {
      return candidate.supportStatus !== undefined;
    })?.supportStatus ?? "native"
  );
}

function getDecisionReason(decision: InteractiveResolutionDecision): string {
  return decision.reason ?? `User selected ${decision.action}.`;
}

function getRenameSource(
  conflict: ImportConflict,
  originalArtifactId: string,
): string {
  return (
    conflict.candidates.find((candidate) => {
      return candidate.artifactId === originalArtifactId;
    })?.source ?? "user-decision"
  );
}

function getSelectedSourceAfterSkip(
  conflict: ImportConflict,
  skippedSource: string,
): string {
  return (
    conflict.candidates.find((candidate) => {
      return candidate.source !== skippedSource;
    })?.source ?? "user-decision"
  );
}

function toLedgerEntry(
  conflict: ImportConflict,
  decision: InteractiveResolutionDecision,
): ResolutionLedgerEntry {
  const base = {
    conflictKey: decision.conflictKey,
    conflictType: conflict.type,
    reason: getDecisionReason(decision),
    target: getConflictTarget(conflict),
  };

  if (decision.action === "rename") {
    return {
      ...base,
      action: "rename",
      originalArtifactId: decision.originalArtifactId,
      finalArtifactId: decision.finalArtifactId,
      source: getRenameSource(conflict, decision.originalArtifactId),
    };
  }

  if (decision.action === "skip") {
    return {
      ...base,
      action: "skip",
      artifactId: decision.artifactId,
      source: decision.source,
      selectedSource: getSelectedSourceAfterSkip(conflict, decision.source),
    };
  }

  return {
    ...base,
    action: "override",
    artifactId:
      conflict.candidates.find((candidate) => {
        return candidate.source === decision.selectedSource;
      })?.artifactId ??
      conflict.candidates[0]?.artifactId ??
      decision.conflictKey,
    selectedSource: decision.selectedSource,
    overriddenSources: decision.overriddenSources,
  };
}

function getLedgerArtifactId(entry: ResolutionLedgerEntry): string {
  if (entry.action === "rename") {
    return entry.finalArtifactId;
  }

  if (entry.action === "skip") {
    return entry.artifactId;
  }

  return entry.artifactId;
}

function getLedgerSelectedSource(entry: ResolutionLedgerEntry): string {
  if (entry.action === "rename") {
    return entry.source;
  }

  if (entry.action === "skip") {
    return entry.selectedSource;
  }

  return entry.selectedSource;
}

function getLedgerOverriddenSources(entry: ResolutionLedgerEntry): string[] {
  if (entry.action === "skip") {
    return [entry.source];
  }

  if (entry.action === "override") {
    return entry.overriddenSources;
  }

  return [];
}

function toResolutionDecision(
  entry: ResolutionLedgerEntry,
  conflict: ImportConflict,
): ResolutionDecision {
  return {
    artifactId: getLedgerArtifactId(entry),
    target: entry.target,
    scopeChain: ["global", "project"],
    selectedSource: getLedgerSelectedSource(entry),
    overriddenBy: getLedgerOverriddenSources(entry),
    status: getConflictStatus(conflict),
    risk: conflict.severity as ResolutionRisk,
  };
}

/**
 * Apply user decisions to conflict facts and produce a provenance ledger.
 */
export function applyResolutionLedger({
  conflicts,
  userDecisions,
}: ApplyResolutionLedgerInput): ApplyResolutionLedgerResult {
  const conflictsByKey = new Map(
    conflicts.map((conflict) => {
      return [conflict.conflictKey, conflict] as const;
    }),
  );
  const ledger = userDecisions.map((decision) => {
    return toLedgerEntry(
      getConflict(conflictsByKey, decision.conflictKey),
      decision,
    );
  });
  const decisions = ledger.map((entry) => {
    return toResolutionDecision(
      entry,
      getConflict(conflictsByKey, entry.conflictKey),
    );
  });

  return {
    decisions,
    ledger,
  };
}
