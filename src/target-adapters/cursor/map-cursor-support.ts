import type {
  ArtifactNode,
  TargetArtifactPlan,
  TargetRenderMode,
  TargetSupportReasonCode,
} from "../../domain/contracts/index.js";

/**
 * Deterministic support mapping produced for one Cursor target artifact.
 */
export interface CursorSupportMapping {
  artifactId: string;
  artifactKind: ArtifactNode["kind"];
  target: "cursor";
  supportStatus: TargetArtifactPlan["supportStatus"];
  renderMode: TargetRenderMode;
  outputPath: string;
  artifactType: string;
  reasonCode: TargetSupportReasonCode;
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

function getRuleSlug(path: string | undefined, artifactId: string): string {
  if (path?.startsWith(".cursor/rules/") && path.endsWith(".mdc")) {
    return path.slice(".cursor/rules/".length, -".mdc".length);
  }

  if (path?.startsWith("skills/")) {
    return path.split("/")[1] ?? artifactId.split("/").at(-1) ?? artifactId;
  }

  return artifactId.split("/").at(-1) ?? artifactId;
}

function isCursorRulePath(path: string | undefined): path is string {
  return (
    typeof path === "string" &&
    path.startsWith(".cursor/rules/") &&
    path.endsWith(".mdc")
  );
}

function hasPortableCursorSkillPayload(
  payload: ArtifactNode["payload"],
): boolean {
  const nonPortableKeys = ["scripts", "assets", "agents"] as const;

  return nonPortableKeys.every((key) => {
    const value = payload[key];

    if (Array.isArray(value)) {
      return value.length === 0;
    }

    if (typeof value === "object" && value !== null) {
      return Object.keys(value).length === 0;
    }

    return value === undefined || value === false;
  });
}

/**
 * Map one canonical artifact onto Cursor's rules, root AGENTS, and MCP surfaces.
 */
export function mapCursorSupport(artifact: ArtifactNode): CursorSupportMapping {
  const sourcePath = getArtifactPath(artifact);
  const selectedSource = getSelectedSource(artifact);
  const ruleSlug = getRuleSlug(sourcePath, artifact.id);

  switch (artifact.kind) {
    case "instruction": {
      if (sourcePath === "AGENTS.md") {
        return {
          artifactId: artifact.id,
          artifactKind: artifact.kind,
          target: "cursor",
          supportStatus: "native",
          renderMode: "native-passthrough",
          outputPath: "AGENTS.md",
          artifactType: "instruction-file",
          reasonCode: "cursor-root-agents-is-unscoped",
          reason:
            "Cursor can pass through the root AGENTS.md surface, but it remains a root-only unscoped container.",
          selectedSource,
          inputArtifacts: [artifact.id],
        };
      }

      if (isCursorRulePath(sourcePath)) {
        return {
          artifactId: artifact.id,
          artifactKind: artifact.kind,
          target: "cursor",
          supportStatus: "native",
          renderMode: "native-passthrough",
          outputPath: sourcePath,
          artifactType: "cursor-rule",
          reasonCode: "native-artifact-passthrough",
          reason: "The instruction is already a native Cursor rule file.",
          selectedSource,
          inputArtifacts: [artifact.id],
        };
      }

      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "cursor",
        supportStatus: "translated",
        renderMode: "translated-file",
        outputPath: `.cursor/rules/${ruleSlug}.mdc`,
        artifactType: "cursor-rule",
        reasonCode: "cursor-rules-primary-surface",
        reason:
          "Cursor project rules are the primary scoped instruction surface, so the artifact is translated into a .mdc rule file.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    }
    case "skill": {
      if (!hasPortableCursorSkillPayload(artifact.payload)) {
        return {
          artifactId: artifact.id,
          artifactKind: artifact.kind,
          target: "cursor",
          supportStatus: "unsupported",
          renderMode: "unrenderable",
          outputPath: `.cursor/rules/${ruleSlug}.mdc`,
          artifactType: "cursor-rule",
          reasonCode: "skill-scripts-not-portable-to-cursor",
          reason:
            "Cursor cannot port Codex skill scripts, assets, or agent metadata into a native rule surface.",
          selectedSource,
          inputArtifacts: [artifact.id],
        };
      }

      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "cursor",
        supportStatus: "degraded",
        renderMode: "translated-file",
        outputPath: `.cursor/rules/${ruleSlug}.mdc`,
        artifactType: "cursor-rule",
        reasonCode: "cursor-rules-primary-surface",
        reason:
          "A text-only skill can be translated into a Cursor rule, but execution-oriented skill semantics are degraded.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    }
    case "mcp-server":
      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "cursor",
        supportStatus: "translated",
        renderMode: "translated-file",
        outputPath: ".cursor/mcp.json",
        artifactType: "json-config-entry",
        reasonCode: "mcp-entry-rendered-into-json",
        reason:
          "The MCP server is translated into Cursor's shared .cursor/mcp.json surface.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    case "template": {
      if (sourcePath === ".cursor/mcp.json") {
        return {
          artifactId: artifact.id,
          artifactKind: artifact.kind,
          target: "cursor",
          supportStatus: "native",
          renderMode: "native-passthrough",
          outputPath: ".cursor/mcp.json",
          artifactType: "json-config-file",
          reasonCode: "native-artifact-passthrough",
          reason: "The template is already a native Cursor MCP config file.",
          selectedSource,
          inputArtifacts: [artifact.id],
        };
      }

      if (isCursorRulePath(sourcePath)) {
        return {
          artifactId: artifact.id,
          artifactKind: artifact.kind,
          target: "cursor",
          supportStatus: "native",
          renderMode: "native-passthrough",
          outputPath: sourcePath,
          artifactType: "cursor-rule",
          reasonCode: "native-artifact-passthrough",
          reason: "The template is already a native Cursor rule file.",
          selectedSource,
          inputArtifacts: [artifact.id],
        };
      }

      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "cursor",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        outputPath: `.cursor/unsupported/${artifact.id}.json`,
        artifactType: "unsupported-artifact",
        reasonCode: "unsupported-target-artifact",
        reason:
          "This template does not map to a supported Cursor surface in Phase 3.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    }
    case "command":
      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "cursor",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        outputPath: `.cursor/unsupported/${artifact.id}.json`,
        artifactType: "unsupported-artifact",
        reasonCode: "no-native-surface-for-command",
        reason:
          "Cursor does not expose a native command artifact surface in Phase 3.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    case "agent":
      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "cursor",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        outputPath: `.cursor/unsupported/${artifact.id}.json`,
        artifactType: "unsupported-artifact",
        reasonCode: "no-portable-surface-for-agent",
        reason:
          "Imported agent metadata does not have a portable Cursor surface in Phase 3.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
    default:
      return {
        artifactId: artifact.id,
        artifactKind: artifact.kind,
        target: "cursor",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        outputPath: `.cursor/unsupported/${artifact.id}.json`,
        artifactType: "unsupported-artifact",
        reasonCode: "unsupported-target-artifact",
        reason:
          "This artifact kind is not mapped onto a Cursor surface in Phase 3.",
        selectedSource,
        inputArtifacts: [artifact.id],
      };
  }
}
