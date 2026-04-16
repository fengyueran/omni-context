import type { ArtifactProvenance, TargetId } from "./artifact-node.js";
import type { ScopeName } from "./scope-model.js";
import type { SupportStatus } from "./support-status.js";

/**
 * User-readable effective config row after scope merge and explicit overrides.
 */
export interface EffectiveConfigEntry {
  artifactId: string;
  target: TargetId;
  scope: ScopeName;
  key: string;
  value: unknown;
  selectedSource: string;
  overriddenBy: string[];
  status: SupportStatus;
  effective: boolean;
  origin: ArtifactProvenance;
}

/**
 * Effective config view grouped by target for inspection and diff rendering.
 */
export interface EffectiveConfigView {
  generatedAt: string;
  target: TargetId;
  entries: EffectiveConfigEntry[];
}

function scoreScope(scope: ScopeName): number {
  return scope === "project" ? 20 : 10;
}

function scoreSource(entry: EffectiveConfigEntry): number {
  if (
    entry.origin.sourceProvider === "user-decision" ||
    entry.selectedSource === "user-decision" ||
    entry.selectedSource === "project-config"
  ) {
    return 2;
  }

  return 1;
}

function createEntryKey(entry: EffectiveConfigEntry): string {
  return `${entry.artifactId}::${entry.target}::${entry.key}`;
}

/**
 * Resolve duplicate rows into the effective entry set shown to users.
 */
export function resolveEffectiveEntries(
  entries: EffectiveConfigEntry[],
): EffectiveConfigEntry[] {
  const groupedEntries = new Map<string, EffectiveConfigEntry[]>();

  for (const entry of entries) {
    const entryKey = createEntryKey(entry);
    const group = groupedEntries.get(entryKey) ?? [];

    group.push(entry);
    groupedEntries.set(entryKey, group);
  }

  return [...groupedEntries.values()].map((group) => {
    const sortedEntries = [...group].sort((left, right) => {
      const leftScore = scoreScope(left.scope) + scoreSource(left);
      const rightScore = scoreScope(right.scope) + scoreSource(right);

      return rightScore - leftScore;
    });
    const [winner, ...losers] = sortedEntries;

    return {
      ...winner,
      effective: true,
      overriddenBy: losers.map((entry) => entry.selectedSource),
    };
  });
}
