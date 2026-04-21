import type {
  ArtifactNode,
  TargetId,
} from "../../domain/contracts/artifact-node.js";
import type {
  ImportConflict,
  ImportConflictCandidate,
} from "../../domain/contracts/import-conflict.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";

function getFinalArtifactId(artifact: ArtifactNode): string {
  const finalArtifactId = artifact.payload.finalArtifactId;

  return typeof finalArtifactId === "string" ? finalArtifactId : artifact.id;
}

function getArtifactTargets(artifact: ArtifactNode): TargetId[] {
  return artifact.targets.map((target) => target.target);
}

function createCandidate(
  packageId: string,
  artifact: ArtifactNode,
  target: TargetId,
): ImportConflictCandidate {
  return {
    artifactId: getFinalArtifactId(artifact),
    source: artifact.provenance.sourceRef,
    packageId,
    target,
  };
}

/**
 * Detect artifacts whose selected final identifiers collide within one target.
 */
export function detectNameConflicts(report: ImportReport): ImportConflict[] {
  const candidatesByTargetAndId = new Map<string, ImportConflictCandidate[]>();

  for (const capabilityPackage of report.packages) {
    for (const artifact of capabilityPackage.artifacts) {
      for (const target of getArtifactTargets(artifact)) {
        const artifactId = getFinalArtifactId(artifact);
        const conflictKey = `name:${target}:${artifactId}`;
        const candidates = candidatesByTargetAndId.get(conflictKey) ?? [];

        candidates.push(
          createCandidate(capabilityPackage.id, artifact, target),
        );
        candidatesByTargetAndId.set(conflictKey, candidates);
      }
    }
  }

  return [...candidatesByTargetAndId.entries()]
    .filter(([, candidates]) => candidates.length > 1)
    .map(([conflictKey, candidates]) => {
      const [firstCandidate] = candidates;

      return {
        conflictKey,
        type: "name",
        severity: "warning",
        message: `Artifact id ${firstCandidate.artifactId} is claimed by multiple sources for ${firstCandidate.target}.`,
        candidates,
        target: firstCandidate.target,
      };
    });
}
