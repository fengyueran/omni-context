import type {
  ArtifactKind,
  ArtifactNode,
  ArtifactTarget,
  TargetId,
} from "../../domain/contracts/artifact-node.js";
import type { CapabilityPackage } from "../../domain/contracts/capability-package.js";
import type { ImportDiagnostics } from "../../domain/contracts/import-diagnostics.js";
import type { CapabilitySource } from "../../domain/contracts/index.js";
import type {
  SourceNormalizer,
  SourceNormalizerOutput,
} from "../contracts/source-normalizer.js";
import type {
  RecognizedArtifactItem,
  RecognizedArtifactSet,
} from "../contracts/source-recognizer.js";

const defaultTargets: TargetId[] = ["codex-cli", "cursor"];

function bucketFromItems<Status extends RecognizedArtifactItem["status"]>(
  items: RecognizedArtifactItem<Status>[],
): ImportDiagnostics["recognition"]["mapped"] {
  return {
    count: items.length,
    items,
  };
}

function getStringDetail(
  item: RecognizedArtifactItem,
  key: string,
): string | undefined {
  const value = item.details?.[key];
  return typeof value === "string" ? value : undefined;
}

function getPackageSource(items: RecognizedArtifactItem[]): CapabilitySource {
  const sourceProvider = getStringDetail(
    items[0] ?? { path: "", kind: "file", status: "mapped" },
    "sourceProvider",
  );
  const sourceRef = getStringDetail(
    items[0] ?? { path: "", kind: "file", status: "mapped" },
    "sourceRef",
  );

  return {
    provider: sourceProvider === "github" ? "github" : "local",
    ref: sourceRef ?? "local-import",
  };
}

function targetsForItem(
  item: RecognizedArtifactItem<"mapped">,
): ArtifactTarget[] {
  const targets = item.target ? [item.target] : defaultTargets;

  return targets.map((target) => {
    return {
      target,
      supportStatus: "native",
    };
  });
}

function toArtifactNode(item: RecognizedArtifactItem<"mapped">): ArtifactNode {
  const sourceProvider = getStringDetail(item, "sourceProvider") ?? "local";
  const sourceRef = getStringDetail(item, "sourceRef") ?? "local-import";

  return {
    id: `local/${item.artifactId}`,
    kind: item.artifactKind as ArtifactKind,
    targets: targetsForItem(item),
    payload: {
      path: item.path,
      recognizer: item.details?.recognizer,
    },
    provenance: {
      sourceProvider,
      sourceRef,
      importedFrom: item.path,
    },
  };
}

function toCapabilityPackage(
  source: CapabilitySource,
  artifacts: ArtifactNode[],
): CapabilityPackage {
  return {
    manifestVersion: 1,
    kind: "capability-package",
    id: "local-capability-package",
    version: "0.0.0-imported",
    displayName: "Local Capability Package",
    description: "Canonical package imported from a local source snapshot.",
    source,
    artifacts,
    dependencies: [],
    compatibility: {
      "codex-cli": "native",
      cursor: "native",
    },
    defaults: {
      enabled: true,
      scope: "global",
      targets: {
        "codex-cli": true,
        cursor: true,
      },
    },
    scope: {
      targetFilter: defaultTargets,
      precedence: ["global", "project"],
      layers: [
        {
          scope: "global",
          enabled: true,
          targets: {
            "codex-cli": true,
            cursor: true,
          },
          overrides: [],
          provenance: {
            sourceProvider: source.provider,
            sourceRef: source.ref,
          },
        },
      ],
    },
  };
}

function buildRecognitionDiagnostics(
  input: RecognizedArtifactSet,
  additionalPartial: RecognizedArtifactItem<"partial">[],
): ImportDiagnostics["recognition"] {
  const partial = [...input.partial, ...additionalPartial];

  return {
    mapped: bucketFromItems(input.mapped),
    partial: bucketFromItems(partial),
    unmapped: bucketFromItems(input.unmapped),
    skipped: bucketFromItems(input.skipped),
  };
}

/**
 * Normalize recognized artifact facts into canonical capability packages.
 *
 * Normalization converts only recognized artifact facts into package/artifact
 * nodes and returns recognition diagnostics unchanged in vocabulary. Source,
 * schema, and conflict report segments remain the responsibility of the import
 * report builder.
 */
export async function normalizeRecognizedArtifacts(
  input: RecognizedArtifactSet,
): Promise<SourceNormalizerOutput> {
  const additionalPartial: RecognizedArtifactItem<"partial">[] = [];
  const convertibleItems = input.mapped.filter((item) => {
    const convertible = Boolean(item.artifactId && item.artifactKind);

    if (!convertible) {
      additionalPartial.push({
        ...item,
        status: "partial",
        reason: "recognized item is missing artifact id or kind",
      });
    }

    return convertible;
  });

  const artifacts = convertibleItems.map(toArtifactNode);
  const packages =
    artifacts.length > 0
      ? [toCapabilityPackage(getPackageSource(convertibleItems), artifacts)]
      : [];

  return {
    packages,
    recognition: buildRecognitionDiagnostics(input, additionalPartial),
  };
}

/**
 * Source normalizer object for recognized artifact sets.
 */
export const recognizedArtifactNormalizer: SourceNormalizer = {
  normalize: normalizeRecognizedArtifacts,
};
