import type {
  ArtifactNode,
  TargetArtifactPlan,
  TargetRenderMode,
  TargetSupportReasonCode,
} from "../../domain/contracts/index.js";

export interface MapCodexSupportOptions {
  trustRequired?: boolean;
}

export interface CodexSupportMapping {
  artifactId: string;
  artifactKind: ArtifactNode["kind"];
  target: "codex-cli";
  supportStatus: TargetArtifactPlan["supportStatus"];
  renderMode: TargetRenderMode;
  outputPath: string;
  artifactType: string;
  reasonCode: TargetSupportReasonCode;
  additionalReasonCodes: TargetSupportReasonCode[];
  reason: string;
  selectedSource: string;
  inputArtifacts: string[];
}

function getArtifactPath(artifact: ArtifactNode): string | undefined {
  const payloadPath = artifact.payload.path;

  if (typeof payloadPath === "string" && payloadPath.length > 0) {
    return payloadPath;
  }

  if (artifact.provenance.importedFrom) {
    return artifact.provenance.importedFrom;
  }

  return undefined;
}

function getSelectedSource(artifact: ArtifactNode): string {
  return `${artifact.provenance.sourceProvider}:${artifact.provenance.sourceRef}`;
}

function getSkillSlug(path: string | undefined, artifactId: string): string {
  if (path?.startsWith("skills/")) {
    return path.split("/")[1] ?? artifactId.split("/").at(-1) ?? artifactId;
  }

  return artifactId.split("/").at(-1) ?? artifactId;
}

/**
 * Map one canonical artifact onto the Codex CLI support surface.
 */
export function mapCodexSupport(
  artifact: ArtifactNode,
  options: MapCodexSupportOptions = {},
): CodexSupportMapping {
  const sourcePath = getArtifactPath(artifact);
  const selectedSource = getSelectedSource(artifact);

  switch (artifact.kind) {
    case "instruction": {
      const isNative = sourcePath === "AGENTS.md";

      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "codex-cli",
        supportStatus: isNative ? "native" : "translated",
        renderMode: isNative ? "native-passthrough" : "aggregated-overlay",
        outputPath: "AGENTS.md",
        artifactType: "instruction-file",
        reasonCode: isNative
          ? "native-artifact-passthrough"
          : "aggregated-rule-overlay",
        additionalReasonCodes: [],
        reason: isNative
          ? "The source artifact is already native for Codex CLI."
          : "The instruction is aggregated into the Codex AGENTS.md surface.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    }
    case "skill": {
      const skillSlug = getSkillSlug(sourcePath, artifact.id);
      const isNative = sourcePath === `skills/${skillSlug}/SKILL.md`;

      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "codex-cli",
        supportStatus: isNative ? "native" : "translated",
        renderMode: isNative ? "native-passthrough" : "translated-file",
        outputPath: `.codex/skills/${skillSlug}/SKILL.md`,
        artifactType: "skill-bundle",
        reasonCode: isNative
          ? "native-artifact-passthrough"
          : "aggregated-rule-overlay",
        additionalReasonCodes: [],
        reason: isNative
          ? "The skill already matches Codex skill bundle layout."
          : "The skill is translated into the Codex skill bundle layout.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    }
    case "mcp-server": {
      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "codex-cli",
        supportStatus: "translated",
        renderMode: "translated-file",
        outputPath: ".codex/config.toml",
        artifactType: "toml-config-entry",
        reasonCode: "mcp-entry-rendered-into-shared-config",
        additionalReasonCodes: options.trustRequired
          ? ["project-trust-required"]
          : [],
        reason: options.trustRequired
          ? "The MCP entry is rendered into project .codex/config.toml and requires project trust to take effect."
          : "The MCP entry is rendered into the shared Codex config TOML surface.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    }
    case "template": {
      const isNative = sourcePath === ".codex/config.toml";

      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "codex-cli",
        supportStatus: isNative ? "native" : "translated",
        renderMode: isNative ? "native-passthrough" : "translated-file",
        outputPath: ".codex/config.toml",
        artifactType: "toml-config-file",
        reasonCode: isNative
          ? "native-artifact-passthrough"
          : "aggregated-rule-overlay",
        additionalReasonCodes: options.trustRequired
          ? ["project-trust-required"]
          : [],
        reason: isNative
          ? "The template is already a native Codex config file."
          : "The template is translated into the Codex config surface.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    }
    case "command":
      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "codex-cli",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        outputPath: `.codex/unsupported/${artifact.id}.json`,
        artifactType: "unsupported-artifact",
        reasonCode: "no-native-surface-for-command",
        additionalReasonCodes: [],
        reason:
          "Codex CLI does not expose a native command artifact surface for this capability.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    case "agent":
      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "codex-cli",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        outputPath: `.codex/unsupported/${artifact.id}.json`,
        artifactType: "unsupported-artifact",
        reasonCode: "no-portable-surface-for-agent",
        additionalReasonCodes: [],
        reason:
          "The imported agent does not have a portable Codex surface in Phase 3.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    default:
      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "codex-cli",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        outputPath: `.codex/unsupported/${artifact.id}.json`,
        artifactType: "unsupported-artifact",
        reasonCode: "unsupported-target-artifact",
        additionalReasonCodes: [],
        reason:
          "This artifact kind is not mapped onto a Codex surface in Phase 3.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
  }
}
