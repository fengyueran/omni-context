import { createRequire } from "node:module";

import type {
  ImportConflict,
  ImportConflictCandidate,
} from "../../domain/contracts/import-conflict.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";

const require = createRequire(import.meta.url);
const semver = require("semver") as {
  intersects(leftRange: string, rightRange: string): boolean;
};

interface DependencyFact {
  dependencyId: string;
  packageId: string;
  source: string;
  versionRange: string;
}

function toCandidate(fact: DependencyFact): ImportConflictCandidate {
  return {
    artifactId: fact.dependencyId,
    source: fact.source,
    packageId: fact.packageId,
    versionRange: fact.versionRange,
  };
}

/**
 * Detect dependency declarations whose semver ranges cannot be satisfied together.
 */
export function detectVersionConflicts(report: ImportReport): ImportConflict[] {
  const factsByDependencyId = new Map<string, DependencyFact[]>();

  for (const capabilityPackage of report.packages) {
    for (const dependency of capabilityPackage.dependencies) {
      const facts = factsByDependencyId.get(dependency.id) ?? [];

      facts.push({
        dependencyId: dependency.id,
        packageId: capabilityPackage.id,
        source: capabilityPackage.source.ref,
        versionRange: dependency.versionRange,
      });
      factsByDependencyId.set(dependency.id, facts);
    }
  }

  const conflicts: ImportConflict[] = [];

  for (const [dependencyId, facts] of factsByDependencyId.entries()) {
    for (let leftIndex = 0; leftIndex < facts.length; leftIndex += 1) {
      for (
        let rightIndex = leftIndex + 1;
        rightIndex < facts.length;
        rightIndex += 1
      ) {
        const left = facts[leftIndex];
        const right = facts[rightIndex];

        if (!semver.intersects(left.versionRange, right.versionRange)) {
          conflicts.push({
            conflictKey: `version:${dependencyId}:${left.packageId}:${right.packageId}`,
            type: "version",
            severity: "warning",
            message: `Dependency ${dependencyId} has incompatible ranges ${left.versionRange} and ${right.versionRange}.`,
            candidates: [toCandidate(left), toCandidate(right)],
            metadata: {
              dependencyId,
              versionRanges: [left.versionRange, right.versionRange],
            },
          });
        }
      }
    }
  }

  return conflicts;
}
