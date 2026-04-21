import type {
  ArtifactNode,
  TargetArtifactPlan,
} from "../../domain/contracts/index.js";

import { mapCursorSupport } from "./map-cursor-support.js";

function toOwnershipMode(
  outputPath: string,
): TargetArtifactPlan["ownershipMode"] {
  if (outputPath === "AGENTS.md") {
    return "user-owned-overlay";
  }

  return "generated-artifact";
}

function toDeleteOnUninstall(outputPath: string): boolean {
  return outputPath.startsWith(".cursor/rules/");
}

/**
 * Convert Cursor support mappings into final inspectable artifact plans.
 */
export function planCursorArtifacts(
  artifacts: ArtifactNode[],
): TargetArtifactPlan[] {
  return artifacts
    .map((artifact) => mapCursorSupport(artifact))
    .map((mapping) => ({
      artifactId: mapping.artifactId,
      artifactKind: mapping.artifactKind,
      target: mapping.target,
      supportStatus: mapping.supportStatus,
      renderMode: mapping.renderMode,
      outputPath: mapping.outputPath,
      artifactType: mapping.artifactType,
      ownershipMode: toOwnershipMode(mapping.outputPath),
      deleteOnUninstall: toDeleteOnUninstall(mapping.outputPath),
      reasonCode: mapping.reasonCode,
      reason: mapping.reason,
      selectedSource: mapping.selectedSource,
      inputArtifacts: mapping.inputArtifacts,
    }));
}
