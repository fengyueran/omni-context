import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { formatImportReport } from "../../src/cli/format-import-report.js";
import { promptForConflictResolution } from "../../src/cli/prompt-for-conflict-resolution.js";
import { runImportGithubCommand } from "../../src/commands/import/github.js";
import { runImportLocalCommand } from "../../src/commands/import/local.js";
import { runResolveConflictsCommand } from "../../src/commands/resolve/conflicts.js";
import type { CapabilityPackage } from "../../src/domain/contracts/capability-package.js";
import type { ImportConflict } from "../../src/domain/contracts/import-conflict.js";
import type { ImportReport } from "../../src/domain/contracts/import-report.js";
import { OmniContextError } from "../../src/shared/errors/omni-context-error.js";

function createPackage(sourceProvider: "local" | "github"): CapabilityPackage {
  return {
    manifestVersion: 1,
    kind: "capability-package",
    id: `${sourceProvider}-package`,
    version: "1.0.0",
    displayName: `${sourceProvider} package`,
    description: `Imported from ${sourceProvider}.`,
    source: {
      provider: sourceProvider,
      ref: sourceProvider === "local" ? "/tmp/local-source" : "owner/repo#main",
    },
    artifacts: [
      {
        id: `${sourceProvider}-artifact`,
        kind: "skill",
        targets: [
          {
            target: "codex-cli",
            supportStatus: "native",
          },
        ],
        payload: {
          path: `skills/${sourceProvider}-artifact/SKILL.md`,
        },
        provenance: {
          sourceProvider,
          sourceRef:
            sourceProvider === "local"
              ? "/tmp/local-source"
              : "owner/repo#main",
        },
      },
    ],
    dependencies: [],
    compatibility: {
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
            sourceProvider,
            sourceRef:
              sourceProvider === "local"
                ? "/tmp/local-source"
                : "owner/repo#main",
          },
        },
      ],
    },
  };
}

function createReport(sourceProvider: "local" | "github"): ImportReport {
  return {
    reportVersion: 1,
    generatedAt: "2026-04-20T01:00:00.000Z",
    provenance: {
      reportId: `import-${sourceProvider}-report`,
      contractFamilyVersion: "phase-2",
      importer: `${sourceProvider}-importer`,
      sourceFingerprint:
        sourceProvider === "local"
          ? "sha256:local-fixture"
          : "1234567890abcdef1234567890abcdef12345678",
    },
    source: {
      snapshot: {
        provider: sourceProvider,
        ref:
          sourceProvider === "local" ? "/tmp/local-source" : "owner/repo#main",
        resolvedRef:
          sourceProvider === "local"
            ? "sha256:local-fixture"
            : "1234567890abcdef1234567890abcdef12345678",
        fetchedAt: "2026-04-20T01:00:00.000Z",
        metadata:
          sourceProvider === "github"
            ? {
                repository: "owner/repo",
              }
            : {},
        entries: [],
      },
      totalEntries: 4,
      fileEntries: 3,
      directoryEntries: 1,
      textEntries: 3,
      binaryEntries: 0,
    },
    recognition: {
      mapped: {
        count: 2,
        items: [],
      },
      partial: {
        count: 1,
        items: [],
      },
      unmapped: {
        count: 1,
        items: [],
      },
      skipped: {
        count: 1,
        items: [],
      },
    },
    schema: {
      valid: true,
      checkedPackages: 1,
      errors: [],
    },
    conflicts: {
      count: 0,
      items: [],
    },
    packages: [createPackage(sourceProvider)],
  };
}

describe("Phase 2 import commands", () => {
  it("runs import local and prints Source Recognition Schema Conflicts sections", async () => {
    const report = createReport("local");
    const result = await runImportLocalCommand(
      ["--path", "/tmp/local-source"],
      {
        importLocalCapabilityPackage: async () => report,
      },
    );

    expect(result.output).toContain("Source");
    expect(result.output).toContain("Recognition");
    expect(result.output).toContain("Schema");
    expect(result.output).toContain("Conflicts");
  });

  it("runs import github and prints resolvedRef plus recognition summary buckets", async () => {
    const report = createReport("github");
    const result = await runImportGithubCommand(
      ["--repo", "owner/repo", "--ref", "main"],
      {
        importGithubCapabilityPackage: async () => report,
      },
    );

    expect(result.output).toContain(
      "resolvedRef=1234567890abcdef1234567890abcdef12345678",
    );
    expect(result.output).toContain("mapped=2");
    expect(result.output).toContain("partial=1");
    expect(result.output).toContain("unmapped=1");
    expect(result.output).toContain("skipped=1");
  });

  it("writes the exact ImportReport JSON when output is provided", async () => {
    const report = createReport("local");
    const outputDirectory = await mkdtemp(join(tmpdir(), "omni-command-test-"));
    const outputPath = join(outputDirectory, "report.json");

    await runImportLocalCommand(
      ["--path", "/tmp/local-source", "--output", outputPath],
      {
        importLocalCapabilityPackage: async () => report,
      },
    );

    const persisted = JSON.parse(
      await readFile(outputPath, "utf8"),
    ) as ImportReport;

    expect(persisted).toEqual(report);
  });

  it("prints schema instancePath and schemaPath details when schema validation fails", () => {
    const report = createReport("local");

    report.schema = {
      valid: false,
      checkedPackages: 1,
      errors: [
        {
          packageId: "local-package",
          instancePath: "/artifacts/0/id",
          schemaPath: "#/properties/artifacts/items/required",
          message: "must have required property 'id'",
        },
      ],
    };

    const rendered = formatImportReport(report);

    expect(rendered).toContain("valid=false");
    expect(rendered).toContain("instancePath=/artifacts/0/id");
    expect(rendered).toContain(
      "schemaPath=#/properties/artifacts/items/required",
    );
  });
});

describe("Phase 2 conflict resolution command", () => {
  it("only offers skip rename override and puts the recommended action first", async () => {
    const choicesSeen: string[][] = [];
    const conflicts: ImportConflict[] = [
      {
        conflictKey: "name:codex-cli:shared-rule",
        type: "name",
        severity: "warning",
        message: "Two sources provide shared-rule.",
        recommendedAction: "rename",
        candidates: [
          {
            artifactId: "shared-rule",
            source: "github:ecc-core",
            target: "codex-cli",
          },
          {
            artifactId: "shared-rule",
            source: "local:core",
            target: "codex-cli",
          },
        ],
      },
    ];

    await promptForConflictResolution(conflicts, {
      selectPrompt: async (config) => {
        choicesSeen.push(config.choices.map((choice) => String(choice.value)));
        return "skip";
      },
      inputPrompt: async () => "unused",
    });

    expect(choicesSeen).toEqual([["rename", "skip", "override"]]);
  });

  it("asks for finalArtifactId on rename and preserves the original and final ids", async () => {
    const conflicts: ImportConflict[] = [
      {
        conflictKey: "name:codex-cli:shared-rule",
        type: "name",
        severity: "warning",
        message: "Two sources provide shared-rule.",
        recommendedAction: "rename",
        candidates: [
          {
            artifactId: "shared-rule",
            source: "github:ecc-core",
            target: "codex-cli",
          },
          {
            artifactId: "shared-rule",
            source: "local:core",
            target: "codex-cli",
          },
        ],
      },
    ];

    const decisions = await promptForConflictResolution(conflicts, {
      selectPrompt: async () => "rename",
      inputPrompt: async () => "local-core/shared-rule",
    });

    expect(decisions).toEqual([
      {
        conflictKey: "name:codex-cli:shared-rule",
        action: "rename",
        originalArtifactId: "shared-rule",
        finalArtifactId: "local-core/shared-rule",
        reason: "User selected rename.",
      },
    ]);
  });

  it("throws OmniContextError when the prompt is cancelled by the user", async () => {
    const conflicts: ImportConflict[] = [
      {
        conflictKey: "path:skills/react-patterns/SKILL.md",
        type: "path",
        severity: "hard-fail",
        message: "Path ownership collides.",
        recommendedAction: "skip",
        candidates: [
          {
            artifactId: "react-patterns",
            source: "github:ecc-core",
            path: "skills/react-patterns/SKILL.md",
          },
          {
            artifactId: "react-patterns-copy",
            source: "local:core",
            path: "skills/react-patterns/SKILL.md",
          },
        ],
      },
    ];

    await expect(
      promptForConflictResolution(conflicts, {
        selectPrompt: async () => {
          throw new Error("User force closed the prompt with 0 null");
        },
        inputPrompt: async () => "unused",
      }),
    ).rejects.toEqual(
      new OmniContextError("Conflict resolution cancelled by user"),
    );
  });

  it("loads the report file, detects conflicts before prompting, and resolves using the prompt handoff only", async () => {
    const report = createReport("github");
    const outputDirectory = await mkdtemp(
      join(tmpdir(), "omni-resolve-command-"),
    );
    const inputPath = join(outputDirectory, "import-report.json");
    const callOrder: string[] = [];
    const detectedConflicts: ImportConflict[] = [
      {
        conflictKey: "target-support:cursor:shared-agent",
        type: "target-support",
        severity: "warning",
        message: "Support differs across sources.",
        recommendedAction: "override",
        target: "cursor",
        candidates: [
          {
            artifactId: "shared-agent",
            source: "github:ecc-core",
            target: "cursor",
            supportStatus: "unsupported",
          },
          {
            artifactId: "shared-agent",
            source: "local:core",
            target: "cursor",
            supportStatus: "native",
          },
        ],
      },
    ];
    const userDecisions = [
      {
        conflictKey: "target-support:cursor:shared-agent",
        action: "override" as const,
        selectedSource: "local:core",
        overriddenSources: ["github:ecc-core"],
        reason: "Prefer the native Cursor implementation.",
      },
    ];

    await readFile(
      await (async () => {
        const serialized = `${JSON.stringify(report, null, 2)}\n`;
        await import("node:fs/promises").then(({ writeFile }) =>
          writeFile(inputPath, serialized, "utf8"),
        );

        return inputPath;
      })(),
      "utf8",
    );

    const result = await runResolveConflictsCommand(["--input", inputPath], {
      detectAndRecommendImportConflicts: async (loadedReport) => {
        callOrder.push("detect");
        expect(loadedReport).toEqual(report);

        return {
          conflicts: detectedConflicts,
        };
      },
      promptForConflictResolution: async (conflicts) => {
        callOrder.push("prompt");
        expect(conflicts).toEqual(detectedConflicts);

        return userDecisions;
      },
      resolveImportConflicts: async (input) => {
        callOrder.push("resolve");
        expect(input).toEqual({
          report,
          userDecisions,
        });

        return {
          conflicts: detectedConflicts,
          decisions: [],
          ledger: [],
          effectiveConfig: {
            generatedAt: report.generatedAt,
            target: "cursor",
            entries: [
              {
                artifactId: "shared-agent",
                target: "cursor",
                scope: "project",
                key: "target-support:cursor:shared-agent",
                value: "override",
                selectedSource: "local:core",
                overriddenBy: ["github:ecc-core"],
                status: "native",
                effective: true,
                origin: {
                  sourceProvider: "user-decision",
                  sourceRef: "target-support:cursor:shared-agent",
                },
                conflictType: "target-support",
                chosenAction: "override",
                reason: "Prefer the native Cursor implementation.",
              },
            ],
          },
        };
      },
    });

    expect(callOrder).toEqual(["detect", "prompt", "resolve"]);
    expect(result.output).toContain("selectedSource=local:core");
    expect(result.output).toContain("overriddenBy=github:ecc-core");
    expect(result.output).toContain("chosenAction=override");
    expect(result.output).toContain(
      "reason=Prefer the native Cursor implementation.",
    );
  });
});
