import type { ArtifactNode } from "../../domain/contracts/artifact-node.js";
import type {
  ImportConflict,
  ImportConflictCandidate,
} from "../../domain/contracts/import-conflict.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";

interface OwnershipClaimFact {
  artifactId: string;
  packageId: string;
  source: string;
  path: string;
}

function getClaimPaths(artifact: ArtifactNode): string[] {
  const directPath = artifact.payload.path;
  const ownershipClaims = artifact.payload.ownershipClaims;
  const paths: string[] = [];

  if (typeof directPath === "string") {
    paths.push(directPath);
  }

  if (Array.isArray(ownershipClaims)) {
    for (const claim of ownershipClaims) {
      if (
        claim &&
        typeof claim === "object" &&
        "path" in claim &&
        typeof claim.path === "string"
      ) {
        paths.push(claim.path);
      }
    }
  }

  return [...new Set(paths)];
}

function toCandidate(claim: OwnershipClaimFact): ImportConflictCandidate {
  return {
    artifactId: claim.artifactId,
    source: claim.source,
    packageId: claim.packageId,
    path: claim.path,
  };
}

/**
 * Detect conflicting ownership claims that would write to the same path.
 */
export function detectPathConflicts(report: ImportReport): ImportConflict[] {
  const claimsByPath = new Map<string, OwnershipClaimFact[]>();

  for (const capabilityPackage of report.packages) {
    for (const artifact of capabilityPackage.artifacts) {
      for (const path of getClaimPaths(artifact)) {
        const claims = claimsByPath.get(path) ?? [];

        claims.push({
          artifactId: artifact.id,
          packageId: capabilityPackage.id,
          source: artifact.provenance.sourceRef,
          path,
        });
        claimsByPath.set(path, claims);
      }
    }
  }

  return [...claimsByPath.entries()]
    .filter(([, claims]) => claims.length > 1)
    .map(([path, claims]) => {
      return {
        conflictKey: `path:${path}`,
        type: "path",
        severity: "hard-fail",
        message: `Multiple ownership claims target ${path}.`,
        candidates: claims.map(toCandidate),
        path,
      };
    });
}
