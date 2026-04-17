import type {
  EffectiveConfigEntry,
  EffectiveConfigView,
} from "../../domain/contracts/effective-config-view.js";
import type { ResolutionLedgerEntry } from "../decision-ledger/apply-resolution-ledger.js";

export interface ConflictExplanationEntry extends EffectiveConfigEntry {
  conflictType: ResolutionLedgerEntry["conflictType"];
  chosenAction: ResolutionLedgerEntry["action"];
  reason: string;
}

function getArtifactId(entry: ResolutionLedgerEntry): string {
  if (entry.action === "rename") {
    return entry.finalArtifactId;
  }

  if (entry.action === "skip") {
    return entry.artifactId;
  }

  return entry.artifactId;
}

function getSelectedSource(entry: ResolutionLedgerEntry): string {
  if (entry.action === "rename") {
    return entry.source;
  }

  if (entry.action === "skip") {
    return entry.selectedSource;
  }

  return entry.selectedSource;
}

function getOverriddenBy(entry: ResolutionLedgerEntry): string[] {
  if (entry.action === "skip") {
    return [entry.source];
  }

  if (entry.action === "override") {
    return entry.overriddenSources;
  }

  return [];
}

function toExplanationEntry(
  entry: ResolutionLedgerEntry,
): ConflictExplanationEntry {
  return {
    artifactId: getArtifactId(entry),
    target: entry.target,
    scope: "project",
    key: entry.conflictKey,
    value: entry.action,
    selectedSource: getSelectedSource(entry),
    overriddenBy: getOverriddenBy(entry),
    status: "native",
    effective: true,
    origin: {
      sourceProvider: "user-decision",
      sourceRef: entry.conflictKey,
    },
    conflictType: entry.conflictType,
    chosenAction: entry.action,
    reason: entry.reason,
  };
}

/**
 * Build the user-readable conflict explanation view from ledger entries.
 */
export function buildConflictExplanations(
  ledger: ResolutionLedgerEntry[],
  generatedAt: string,
): EffectiveConfigView {
  const entries = ledger.map(toExplanationEntry);

  return {
    generatedAt,
    target: entries[0]?.target ?? "codex-cli",
    entries,
  };
}
