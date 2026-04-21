import type {
  ArtifactNode,
  TargetArtifactPlan,
} from "../../domain/contracts/index.js";

import {
  type CodexSupportMapping,
  type MapCodexSupportOptions,
  mapCodexSupport,
} from "./map-codex-support.js";

function toOwnershipMode(
  mapping: CodexSupportMapping,
): TargetArtifactPlan["ownershipMode"] {
  if (mapping.outputPath === "AGENTS.md") {
    return "user-owned-overlay";
  }

  return "generated-artifact";
}

function toDeleteOnUninstall(mapping: CodexSupportMapping): boolean {
  return mapping.outputPath.startsWith(".codex/skills/");
}

/**
 * Convert Codex support mappings into final inspectable artifact plans.
 */
export function planCodexArtifacts(
  artifacts: ArtifactNode[],
  options: MapCodexSupportOptions = {},
): TargetArtifactPlan[] {
  return artifacts
    .map((artifact) => mapCodexSupport(artifact, options))
    .map((mapping) => ({
      artifactId: mapping.artifactId,
      artifactKind: mapping.artifactKind,
      target: mapping.target,
      supportStatus: mapping.supportStatus,
      renderMode: mapping.renderMode,
      outputPath: mapping.outputPath,
      artifactType: mapping.artifactType,
      ownershipMode: toOwnershipMode(mapping),
      deleteOnUninstall: toDeleteOnUninstall(mapping),
      reasonCode: mapping.reasonCode,
      reason:
        mapping.additionalReasonCodes.length > 0
          ? `${mapping.reason} Additional constraints: ${mapping.additionalReasonCodes.join(", ")}.`
          : mapping.reason,
      selectedSource: mapping.selectedSource,
      inputArtifacts: mapping.inputArtifacts,
    }));
}
