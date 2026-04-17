import type { ArtifactNode } from "../../src/domain/contracts/artifact-node.js";
import type { CapabilityPackage } from "../../src/domain/contracts/capability-package.js";
import type { ImportReport } from "../../src/domain/contracts/import-report.js";
import {
  detectAndRecommendImportConflicts,
  resolveImportConflicts,
} from "../../src/application/use-cases/resolve-import-conflicts.js";

function createArtifact(input: {
  id: string;
  sourceRef: string;
  target?: ArtifactNode["targets"][number];
  payload?: Record<string, unknown>;
}): ArtifactNode {
  return {
    id: input.id,
    kind: "skill",
    targets: input.target ? [input.target] : [],
    payload: input.payload ?? {},
    provenance: {
      sourceProvider: "github",
      sourceRef: input.sourceRef,
    },
  };
}

function createPackage(input: {
  id: string;
  sourceRef: string;
  artifacts: ArtifactNode[];
  dependencies?: CapabilityPackage["dependencies"];
  compatibility?: CapabilityPackage["compatibility"];
}): CapabilityPackage {
  return {
    manifestVersion: 1,
    kind: "capability-package",
    id: input.id,
    version: "1.0.0",
    displayName: input.id,
    description: `Imported package ${input.id}.`,
    source: {
      provider: "github",
      ref: input.sourceRef,
    },
    artifacts: input.artifacts,
    dependencies: input.dependencies ?? [],
    compatibility: input.compatibility ?? {
      "codex-cli": "native",
    },
    defaults: {
      enabled: true,
      scope: "global",
      targets: {
        "codex-cli": true,
      },
    },
    scope: {
      targetFilter: ["codex-cli"],
      precedence: ["global", "project"],
      layers: [
        {
          scope: "global",
          enabled: true,
          targets: {
            "codex-cli": true,
          },
          overrides: [],
          provenance: {
            sourceProvider: "module-default",
            sourceRef: input.sourceRef,
          },
        },
      ],
    },
  };
}

function createReport(packages: CapabilityPackage[]): ImportReport {
  return {
    reportVersion: 1,
    generatedAt: "2026-04-17T09:55:53Z",
    provenance: {
      reportId: "import-report-resolution-engine",
      contractFamilyVersion: "phase-2",
      importer: "test-importer",
      sourceFingerprint: "sha256:resolution-engine",
    },
    source: {
      snapshot: {
        provider: "github",
        ref: "affaan-m/everything-claude-code#main",
        resolvedRef: "9b7f1d5",
        fetchedAt: "2026-04-17T09:55:53Z",
        metadata: {},
        entries: [],
      },
      totalEntries: 0,
      fileEntries: 0,
      directoryEntries: 0,
      textEntries: 0,
      binaryEntries: 0,
    },
    recognition: {
      mapped: {
        count: 0,
        items: [],
      },
      partial: {
        count: 0,
        items: [],
      },
      unmapped: {
        count: 0,
        items: [],
      },
      skipped: {
        count: 0,
        items: [],
      },
    },
    schema: {
      valid: true,
      checkedPackages: packages.length,
      errors: [],
    },
    conflicts: {
      count: 0,
      items: [],
    },
    packages,
  };
}

describe("detectAndRecommendImportConflicts", () => {
  it("detects name conflicts when two artifacts resolve to the same final id", async () => {
    const report = createReport([
      createPackage({
        id: "ecc-core",
        sourceRef: "github:ecc-core",
        artifacts: [
          createArtifact({
            id: "shared-rule",
            sourceRef: "github:ecc-core",
            target: {
              target: "codex-cli",
              supportStatus: "native",
            },
          }),
        ],
      }),
      createPackage({
        id: "local-core",
        sourceRef: "local:core",
        artifacts: [
          createArtifact({
            id: "shared-rule",
            sourceRef: "local:core",
            target: {
              target: "codex-cli",
              supportStatus: "translated",
            },
          }),
        ],
      }),
    ]);

    const result = await detectAndRecommendImportConflicts(report);
    const conflict = result.conflicts.find((item) => item.type === "name");

    expect(conflict?.recommendedAction).toBe("rename");
    expect(conflict?.candidates).toHaveLength(2);
  });

  it("detects hard-fail path conflicts when two ownership claims use the same path", async () => {
    const report = createReport([
      createPackage({
        id: "ecc-core",
        sourceRef: "github:ecc-core",
        artifacts: [
          createArtifact({
            id: "react-patterns",
            sourceRef: "github:ecc-core",
            payload: {
              path: "skills/react-patterns/SKILL.md",
            },
          }),
        ],
      }),
      createPackage({
        id: "local-core",
        sourceRef: "local:core",
        artifacts: [
          createArtifact({
            id: "react-patterns-copy",
            sourceRef: "local:core",
            payload: {
              path: "skills/react-patterns/SKILL.md",
            },
          }),
        ],
      }),
    ]);

    const result = await detectAndRecommendImportConflicts(report);
    const conflict = result.conflicts.find((item) => item.type === "path");

    expect(conflict?.severity).toBe("hard-fail");
    expect(conflict?.recommendedAction).toBe("skip");
    expect(conflict?.path).toBe("skills/react-patterns/SKILL.md");
  });

  it("detects version conflicts when dependency ranges do not intersect", async () => {
    const report = createReport([
      createPackage({
        id: "ecc-core",
        sourceRef: "github:ecc-core",
        artifacts: [],
        dependencies: [
          {
            id: "typescript",
            versionRange: "^5.0.0",
          },
        ],
      }),
      createPackage({
        id: "local-core",
        sourceRef: "local:core",
        artifacts: [],
        dependencies: [
          {
            id: "typescript",
            versionRange: "<4.9.0",
          },
        ],
      }),
    ]);

    const result = await detectAndRecommendImportConflicts(report);
    const conflict = result.conflicts.find((item) => item.type === "version");

    expect(conflict?.recommendedAction).toBe("skip");
    expect(conflict?.candidates.map((candidate) => candidate.versionRange)).toEqual([
      "^5.0.0",
      "<4.9.0",
    ]);
  });

  it("detects target-support conflicts when unsupported candidates compete with stronger support", async () => {
    const report = createReport([
      createPackage({
        id: "ecc-core",
        sourceRef: "github:ecc-core",
        artifacts: [
          createArtifact({
            id: "shared-agent",
            sourceRef: "github:ecc-core",
            target: {
              target: "cursor",
              supportStatus: "unsupported",
            },
          }),
        ],
      }),
      createPackage({
        id: "local-core",
        sourceRef: "local:core",
        artifacts: [
          createArtifact({
            id: "shared-agent",
            sourceRef: "local:core",
            target: {
              target: "cursor",
              supportStatus: "native",
            },
          }),
        ],
      }),
    ]);

    const result = await detectAndRecommendImportConflicts(report);
    const conflict = result.conflicts.find(
      (item) => item.type === "target-support",
    );

    expect(conflict?.recommendedAction).toBe("override");
    expect(conflict?.candidates.map((candidate) => candidate.supportStatus)).toEqual([
      "unsupported",
      "native",
    ]);
  });
});

describe("resolveImportConflicts", () => {
  it("records rename decisions without rewriting the original artifact id", async () => {
    const report = createReport([
      createPackage({
        id: "ecc-core",
        sourceRef: "github:ecc-core",
        artifacts: [
          createArtifact({
            id: "shared-rule",
            sourceRef: "github:ecc-core",
            target: {
              target: "codex-cli",
              supportStatus: "native",
            },
          }),
        ],
      }),
      createPackage({
        id: "local-core",
        sourceRef: "local:core",
        artifacts: [
          createArtifact({
            id: "shared-rule",
            sourceRef: "local:core",
            target: {
              target: "codex-cli",
              supportStatus: "translated",
            },
          }),
        ],
      }),
    ]);

    const result = await resolveImportConflicts({
      report,
      userDecisions: [
        {
          conflictKey: "name:codex-cli:shared-rule",
          action: "rename",
          originalArtifactId: "shared-rule",
          finalArtifactId: "local-core/shared-rule",
          reason: "Keep both imported rules.",
        },
      ],
    });

    expect(report.packages[1].artifacts[0].id).toBe("shared-rule");
    expect(result.ledger).toContainEqual(
      expect.objectContaining({
        action: "rename",
        originalArtifactId: "shared-rule",
        finalArtifactId: "local-core/shared-rule",
        reason: "Keep both imported rules.",
      }),
    );
  });

  it("records skipped candidates in provenance instead of dropping them silently", async () => {
    const report = createReport([
      createPackage({
        id: "ecc-core",
        sourceRef: "github:ecc-core",
        artifacts: [
          createArtifact({
            id: "react-patterns",
            sourceRef: "github:ecc-core",
            payload: {
              path: "skills/react-patterns/SKILL.md",
            },
          }),
        ],
      }),
      createPackage({
        id: "local-core",
        sourceRef: "local:core",
        artifacts: [
          createArtifact({
            id: "react-patterns-copy",
            sourceRef: "local:core",
            payload: {
              path: "skills/react-patterns/SKILL.md",
            },
          }),
        ],
      }),
    ]);

    const result = await resolveImportConflicts({
      report,
      userDecisions: [
        {
          conflictKey: "path:skills/react-patterns/SKILL.md",
          action: "skip",
          artifactId: "react-patterns-copy",
          source: "local:core",
          reason: "Path is already owned by ECC.",
        },
      ],
    });

    expect(result.ledger).toContainEqual(
      expect.objectContaining({
        action: "skip",
        artifactId: "react-patterns-copy",
        source: "local:core",
        reason: "Path is already owned by ECC.",
      }),
    );
    expect(result.effectiveConfig.entries).toContainEqual(
      expect.objectContaining({
        selectedSource: "github:ecc-core",
        overriddenBy: ["local:core"],
      }),
    );
  });

  it("returns conflicts, decisions, effectiveConfig, and ledger with selectedSource explanations", async () => {
    const report = createReport([
      createPackage({
        id: "ecc-core",
        sourceRef: "github:ecc-core",
        artifacts: [
          createArtifact({
            id: "shared-agent",
            sourceRef: "github:ecc-core",
            target: {
              target: "cursor",
              supportStatus: "unsupported",
            },
          }),
        ],
      }),
      createPackage({
        id: "local-core",
        sourceRef: "local:core",
        artifacts: [
          createArtifact({
            id: "shared-agent",
            sourceRef: "local:core",
            target: {
              target: "cursor",
              supportStatus: "native",
            },
          }),
        ],
      }),
    ]);

    const result = await resolveImportConflicts({
      report,
      userDecisions: [
        {
          conflictKey: "target-support:cursor:shared-agent",
          action: "override",
          selectedSource: "local:core",
          overriddenSources: ["github:ecc-core"],
          reason: "Prefer the native Cursor implementation.",
        },
      ],
    });

    expect(result.conflicts).toContainEqual(
      expect.objectContaining({
        type: "target-support",
        recommendedAction: "override",
      }),
    );
    expect(result.decisions).toContainEqual(
      expect.objectContaining({
        artifactId: "shared-agent",
        selectedSource: "local:core",
        overriddenBy: ["github:ecc-core"],
      }),
    );
    expect(result.effectiveConfig.entries).toContainEqual(
      expect.objectContaining({
        selectedSource: "local:core",
        overriddenBy: ["github:ecc-core"],
        conflictType: "target-support",
        chosenAction: "override",
        reason: "Prefer the native Cursor implementation.",
      }),
    );
    expect(result.ledger).toContainEqual(
      expect.objectContaining({
        action: "override",
        selectedSource: "local:core",
        overriddenSources: ["github:ecc-core"],
      }),
    );
  });

  it("rejects userDecisions with actions outside skip rename override before applying the ledger", async () => {
    const report = createReport([]);
    const illegalDecision = {
      conflictKey: "name:codex-cli:shared-rule",
      action: "vendor",
      originalArtifactId: "shared-rule",
      finalArtifactId: "third-party/shared-rule",
    };

    await expect(
      resolveImportConflicts({
        report,
        userDecisions: [illegalDecision as never],
      }),
    ).rejects.toThrow("vendor");
  });
});
