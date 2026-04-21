import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { ResolveImportConflictsInput } from "../../src/application/use-cases/resolve-import-conflicts.js";
import { runGenerateTargetsCommand } from "../../src/commands/generate/targets.js";
import type {
  EffectiveConfigView,
  ImportReport,
  InteractiveResolutionDecision,
  ResolutionDecision,
} from "../../src/domain/contracts/index.js";

function createImportReport(): ImportReport {
  return {
    reportVersion: 1,
    generatedAt: "2026-04-21T05:00:00.000Z",
    provenance: {
      reportId: "import-phase-3",
      contractFamilyVersion: "phase-2",
      importer: "local-importer",
      sourceFingerprint: "sha256:phase-3-report",
    },
    source: {
      snapshot: {
        provider: "local",
        ref: "/tmp/ecc-sample",
        resolvedRef: "sha256:phase-3-report",
        fetchedAt: "2026-04-21T05:00:00.000Z",
        metadata: {},
        entries: [],
      },
      totalEntries: 3,
      fileEntries: 3,
      directoryEntries: 0,
      textEntries: 3,
      binaryEntries: 0,
    },
    recognition: {
      mapped: {
        count: 3,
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
      checkedPackages: 1,
      errors: [],
    },
    conflicts: {
      count: 0,
      items: [],
    },
    packages: [
      {
        manifestVersion: 1,
        kind: "capability-package",
        id: "ecc-core",
        version: "1.0.0",
        displayName: "ECC Core",
        description: "Planning command fixture.",
        source: {
          provider: "local",
          ref: "/tmp/ecc-sample",
        },
        artifacts: [
          {
            id: "instruction/agents",
            kind: "instruction",
            targets: [
              {
                target: "codex-cli",
                supportStatus: "native",
              },
              {
                target: "cursor",
                supportStatus: "translated",
              },
            ],
            payload: {
              path: "AGENTS.md",
            },
            provenance: {
              sourceProvider: "local",
              sourceRef: "/tmp/ecc-sample",
              importedFrom: "AGENTS.md",
            },
          },
          {
            id: "skill/react-patterns",
            kind: "skill",
            targets: [
              {
                target: "codex-cli",
                supportStatus: "native",
              },
              {
                target: "cursor",
                supportStatus: "degraded",
              },
            ],
            payload: {
              path: "skills/react-patterns/SKILL.md",
            },
            provenance: {
              sourceProvider: "local",
              sourceRef: "/tmp/ecc-sample",
              importedFrom: "skills/react-patterns/SKILL.md",
            },
          },
          {
            id: "mcp-server/context7",
            kind: "mcp-server",
            targets: [
              {
                target: "codex-cli",
                supportStatus: "translated",
              },
              {
                target: "cursor",
                supportStatus: "translated",
              },
            ],
            payload: {
              path: "mcp-configs/context7.json",
            },
            provenance: {
              sourceProvider: "local",
              sourceRef: "/tmp/ecc-sample",
            },
          },
        ],
        dependencies: [],
        compatibility: {
          "codex-cli": "native",
          cursor: "translated",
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
          targetFilter: ["codex-cli", "cursor"],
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
                sourceProvider: "module-default",
                sourceRef: "defaults",
              },
            },
          ],
        },
      },
    ],
  };
}

describe("generate targets command", () => {
  it("reads an ImportReport handoff and emits both codex-cli and cursor plans for --target all", async () => {
    const writes: string[] = [];
    const result = await runGenerateTargetsCommand(
      ["--input", "report.json", "--target", "all"],
      {
        readReportFile: async () => createImportReport(),
        writeStdout: (output) => {
          writes.push(output);
        },
        now: () => new Date("2026-04-21T06:00:00.000Z"),
      },
    );

    expect(result.planningReport.targets).toEqual(["codex-cli", "cursor"]);
    expect(
      result.planningReport.plans.map((plan) => [plan.target, plan.outputPath]),
    ).toEqual(
      expect.arrayContaining([
        ["codex-cli", "AGENTS.md"],
        ["codex-cli", ".codex/config.toml"],
        ["cursor", "AGENTS.md"],
        ["cursor", ".cursor/mcp.json"],
      ]),
    );
    expect(writes).toHaveLength(1);
    expect(writes[0]).toContain('"targets": [');
    expect(writes[0]).toContain('"codex-cli"');
    expect(writes[0]).toContain('"cursor"');
  });

  it("applies resolveImportConflicts before planning when --decisions is provided", async () => {
    const decisions: InteractiveResolutionDecision[] = [
      {
        conflictKey: "name:skill/react-patterns",
        action: "rename",
        originalArtifactId: "skill/react-patterns",
        finalArtifactId: "skill/react-patterns-v2",
      },
    ];
    const resolveCalls: ResolveImportConflictsInput[] = [];
    const supportOutcomes: ResolutionDecision[] = [
      {
        artifactId: "instruction/agents",
        target: "codex-cli",
        scopeChain: ["global", "project"],
        selectedSource: "user-decision",
        overriddenBy: [],
        status: "native",
        risk: "none",
      },
    ];
    const effectiveConfig: EffectiveConfigView = {
      generatedAt: "2026-04-21T06:30:00.000Z",
      target: "codex-cli",
      entries: [
        {
          artifactId: "ecc-core",
          target: "codex-cli",
          scope: "project",
          key: "targets.codex-cli",
          value: true,
          selectedSource: "user-decision",
          overriddenBy: [],
          status: "native",
          effective: true,
          origin: {
            sourceProvider: "user-decision",
            sourceRef: "decision-file",
          },
        },
      ],
    };

    const result = await runGenerateTargetsCommand(
      [
        "--input",
        "report.json",
        "--decisions",
        "decisions.json",
        "--target",
        "codex-cli",
      ],
      {
        readReportFile: async () => createImportReport(),
        readDecisionsFile: async () => decisions,
        resolveImportConflicts: async (input) => {
          resolveCalls.push(input);

          return {
            conflicts: [],
            decisions: supportOutcomes,
            effectiveConfig,
            ledger: [],
          };
        },
        now: () => new Date("2026-04-21T06:31:00.000Z"),
      },
    );

    expect(resolveCalls).toHaveLength(1);
    expect(resolveCalls[0]?.userDecisions).toEqual(decisions);
    expect(result.userDecisions).toEqual(decisions);
    expect(result.planningReport.targets).toEqual(["codex-cli"]);
    expect(
      result.planningReport.plans.every((plan) => plan.target === "codex-cli"),
    ).toBe(true);
    expect(
      result.planningReport.plans.find(
        (plan) => plan.outputPath === ".codex/config.toml",
      )?.reason,
    ).toContain("project-trust-required");
  });

  it("writes the planning report JSON to --output instead of stdout", async () => {
    const outputDirectory = await mkdtemp(
      join(tmpdir(), "omni-generate-targets-"),
    );
    const outputPath = join(outputDirectory, "target-plan.json");
    const writes: string[] = [];
    const result = await runGenerateTargetsCommand(
      ["--input", "report.json", "--output", outputPath],
      {
        readReportFile: async () => createImportReport(),
        writeStdout: (output) => {
          writes.push(output);
        },
        now: () => new Date("2026-04-21T07:00:00.000Z"),
      },
    );
    const persisted = JSON.parse(
      await readFile(outputPath, "utf8"),
    ) as typeof result.planningReport;

    expect(writes).toEqual([]);
    expect(persisted).toEqual(result.planningReport);
  });
});
