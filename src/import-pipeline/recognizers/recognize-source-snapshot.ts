import type {
  ArtifactKind,
  TargetId,
} from "../../domain/contracts/artifact-node.js";
import type {
  SourceSnapshot,
  SourceSnapshotEntry,
} from "../../domain/contracts/source-snapshot.js";
import type {
  RecognizedArtifactItem,
  RecognizedArtifactSet,
  SourceRecognizer,
} from "../contracts/source-recognizer.js";

interface RecognitionRule {
  name: string;
  artifactKind: ArtifactKind;
  target?: TargetId;
  matches(path: string): boolean;
  artifactId(path: string): string;
}

const recognitionRules: RecognitionRule[] = [
  {
    name: "claude-plugin-manifest",
    artifactKind: "doc",
    matches: (path) => path === ".claude-plugin/plugin.json",
    artifactId: () => "manifest/claude-plugin",
  },
  {
    name: "install-modules-manifest",
    artifactKind: "doc",
    matches: (path) => path === "manifests/install-modules.json",
    artifactId: () => "manifest/install-modules",
  },
  {
    name: "install-components-manifest",
    artifactKind: "doc",
    matches: (path) => path === "manifests/install-components.json",
    artifactId: () => "manifest/install-components",
  },
  {
    name: "install-profiles-manifest",
    artifactKind: "doc",
    matches: (path) => path === "manifests/install-profiles.json",
    artifactId: () => "manifest/install-profiles",
  },
  {
    name: "root-agents-instructions",
    artifactKind: "instruction",
    matches: (path) => path === "AGENTS.md",
    artifactId: () => "instruction/agents",
  },
  {
    name: "agent-markdown",
    artifactKind: "agent",
    matches: (path) => /^agents\/[^/]+\.md$/.test(path),
    artifactId: (path) =>
      `agent/${removeExtension(path.split("/").at(-1) ?? path)}`,
  },
  {
    name: "skill-markdown",
    artifactKind: "skill",
    matches: (path) => /^skills\/[^/]+\/SKILL\.md$/.test(path),
    artifactId: (path) => `skill/${path.split("/")[1]}`,
  },
  {
    name: "command-markdown",
    artifactKind: "command",
    matches: (path) => /^commands\/[^/]+\.md$/.test(path),
    artifactId: (path) =>
      `command/${removeExtension(path.split("/").at(-1) ?? path)}`,
  },
  {
    name: "codex-config",
    artifactKind: "template",
    target: "codex-cli",
    matches: (path) => path === ".codex/config.toml",
    artifactId: () => "config/codex-cli",
  },
  {
    name: "cursor-config",
    artifactKind: "template",
    target: "cursor",
    matches: (path) => /^\.cursor\/[^/]+$/.test(path),
    artifactId: (path) =>
      `config/cursor/${removeExtension(path.split("/").at(-1) ?? path)}`,
  },
  {
    name: "mcp-config",
    artifactKind: "mcp-server",
    matches: (path) => /^mcp-configs\/[^/]+$/.test(path),
    artifactId: (path) =>
      `mcp-server/${removeExtension(path.split("/").at(-1) ?? path)}`,
  },
];

const skippedPathPatterns = [
  /^\.git(?:\/|$)/,
  /^node_modules(?:\/|$)/,
  /^dist(?:\/|$)/,
  /^coverage(?:\/|$)/,
];

function removeExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}

function isContainerDirectory(entry: SourceSnapshotEntry): boolean {
  if (entry.kind !== "dir") {
    return false;
  }

  return [
    ".claude-plugin",
    ".codex",
    ".cursor",
    "agents",
    "commands",
    "manifests",
    "mcp-configs",
    "skills",
  ].some(
    (containerPath) =>
      entry.path === containerPath ||
      entry.path.startsWith(`${containerPath}/`),
  );
}

function shouldSkipEntry(entry: SourceSnapshotEntry): string | undefined {
  if (entry.kind === "file" && entry.binary) {
    return "binary file";
  }

  if (skippedPathPatterns.some((pattern) => pattern.test(entry.path))) {
    return "out-of-scope generated or dependency path";
  }

  if (isContainerDirectory(entry)) {
    return "recognized container directory";
  }

  return undefined;
}

function toMappedItem(
  entry: SourceSnapshotEntry,
  rule: RecognitionRule,
  snapshot: SourceSnapshot,
): RecognizedArtifactItem<"mapped"> {
  return {
    path: entry.path,
    kind: entry.kind,
    status: "mapped",
    artifactId: rule.artifactId(entry.path),
    artifactKind: rule.artifactKind,
    ...(rule.target ? { target: rule.target } : {}),
    details: {
      recognizer: rule.name,
      sourceProvider: snapshot.provider,
      sourceRef: snapshot.ref,
    },
  };
}

function toSkippedItem(
  entry: SourceSnapshotEntry,
  reason: string,
): RecognizedArtifactItem<"skipped"> {
  return {
    path: entry.path,
    kind: entry.kind,
    status: "skipped",
    reason,
  };
}

function toUnmappedItem(
  entry: SourceSnapshotEntry,
): RecognizedArtifactItem<"unmapped"> {
  return {
    path: entry.path,
    kind: entry.kind,
    status: "unmapped",
    reason: "no recognition rule matched",
  };
}

/**
 * Recognize raw snapshot entries using explicit manifests before conventions.
 *
 * The recognizer preserves all entries in one of four public buckets:
 * `mapped`, `partial`, `unmapped`, or `skipped`. This keeps unknown and skipped
 * content visible to diagnostics while avoiding source-specific hardcoding.
 */
export async function recognizeSourceSnapshot(
  snapshot: SourceSnapshot,
): Promise<RecognizedArtifactSet> {
  const mapped: RecognizedArtifactItem<"mapped">[] = [];
  const skipped: RecognizedArtifactItem<"skipped">[] = [];
  const consumedPaths = new Set<string>();

  for (const rule of recognitionRules) {
    for (const entry of snapshot.entries) {
      if (consumedPaths.has(entry.path) || entry.kind !== "file") {
        continue;
      }

      const skipReason = shouldSkipEntry(entry);

      if (skipReason) {
        consumedPaths.add(entry.path);
        skipped.push(toSkippedItem(entry, skipReason));
        continue;
      }

      if (!rule.matches(entry.path)) {
        continue;
      }

      consumedPaths.add(entry.path);
      mapped.push(toMappedItem(entry, rule, snapshot));
    }
  }

  const unmapped: RecognizedArtifactItem<"unmapped">[] = [];

  for (const entry of snapshot.entries) {
    if (consumedPaths.has(entry.path)) {
      continue;
    }

    const skipReason = shouldSkipEntry(entry);

    if (skipReason) {
      skipped.push(toSkippedItem(entry, skipReason));
      continue;
    }

    unmapped.push(toUnmappedItem(entry));
  }

  return {
    mapped,
    partial: [],
    unmapped,
    skipped,
  };
}

/**
 * Source recognizer object for raw source snapshots.
 */
export const sourceSnapshotRecognizer: SourceRecognizer = {
  recognize: recognizeSourceSnapshot,
};
