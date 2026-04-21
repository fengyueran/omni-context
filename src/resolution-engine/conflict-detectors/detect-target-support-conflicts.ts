import type {
  ArtifactNode,
  TargetId,
} from "../../domain/contracts/artifact-node.js";
import type {
  ImportConflict,
  ImportConflictCandidate,
} from "../../domain/contracts/import-conflict.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";
import type { SupportStatus } from "../../domain/contracts/support-status.js";

const supportStatusScore: Record<SupportStatus, number> = {
  unsupported: 0,
  degraded: 1,
  translated: 2,
  native: 3,
};

function getFinalArtifactId(artifact: ArtifactNode): string {
  const finalArtifactId = artifact.payload.finalArtifactId;

  return typeof finalArtifactId === "string" ? finalArtifactId : artifact.id;
}

function toCandidate(
  packageId: string,
  artifact: ArtifactNode,
  target: TargetId,
  supportStatus: SupportStatus,
): ImportConflictCandidate {
  return {
    artifactId: getFinalArtifactId(artifact),
    source: artifact.provenance.sourceRef,
    packageId,
    target,
    supportStatus,
  };
}

function hasLowerSupportCompetition(
  candidates: ImportConflictCandidate[],
): boolean {
  const scores = candidates.map((candidate) => {
    return supportStatusScore[candidate.supportStatus ?? "unsupported"];
  });
  const lowestScore = Math.min(...scores);
  const highestScore = Math.max(...scores);

  return (
    lowestScore < supportStatusScore.translated && highestScore > lowestScore
  );
}

function getRecommendedSource(candidates: ImportConflictCandidate[]): string {
  return [...candidates].sort((left, right) => {
    const leftScore = supportStatusScore[left.supportStatus ?? "unsupported"];
    const rightScore = supportStatusScore[right.supportStatus ?? "unsupported"];

    return rightScore - leftScore;
  })[0].source;
}

/**
 * Detect support-status competition for the same artifact and target.
 */
export function detectTargetSupportConflicts(
  report: ImportReport,
): ImportConflict[] {
  const candidatesByTargetAndId = new Map<string, ImportConflictCandidate[]>();

  for (const capabilityPackage of report.packages) {
    for (const artifact of capabilityPackage.artifacts) {
      for (const target of artifact.targets) {
        const artifactId = getFinalArtifactId(artifact);
        const conflictKey = `target-support:${target.target}:${artifactId}`;
        const candidates = candidatesByTargetAndId.get(conflictKey) ?? [];

        candidates.push(
          toCandidate(
            capabilityPackage.id,
            artifact,
            target.target,
            target.supportStatus,
          ),
        );
        candidatesByTargetAndId.set(conflictKey, candidates);
      }
    }
  }

  return [...candidatesByTargetAndId.entries()]
    .filter(([, candidates]) => {
      return candidates.length > 1 && hasLowerSupportCompetition(candidates);
    })
    .map(([conflictKey, candidates]) => {
      const [firstCandidate] = candidates;

      return {
        conflictKey,
        type: "target-support",
        severity: "warning",
        message: `Support status differs for ${firstCandidate.artifactId} on ${firstCandidate.target}.`,
        candidates,
        target: firstCandidate.target,
        metadata: {
          recommendedSelectedSource: getRecommendedSource(candidates),
        },
      };
    });
}
