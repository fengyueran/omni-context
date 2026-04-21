import { formatTargetPlanReport } from "../../src/cli/format-target-plan-report.js";
import { runReportSupportCommand } from "../../src/commands/report/support.js";
import type { TargetPlanningReport } from "../../src/domain/contracts/index.js";

function createPlanningReport(): TargetPlanningReport {
  return {
    schemaVersion: 1,
    generatedAt: "2026-04-21T07:30:00.000Z",
    manifestDigest: "sha256:phase-3-plan",
    targets: ["codex-cli", "cursor"],
    plans: [
      {
        artifactId: "instruction/agents",
        artifactKind: "instruction",
        target: "codex-cli",
        supportStatus: "native",
        renderMode: "native-passthrough",
        outputPath: "AGENTS.md",
        artifactType: "instruction-file",
        ownershipMode: "user-owned-overlay",
        deleteOnUninstall: false,
        reasonCode: "native-artifact-passthrough",
        reason: "The source artifact is already native for Codex CLI.",
        selectedSource: "local:/tmp/ecc-sample",
        inputArtifacts: ["instruction/agents"],
      },
      {
        artifactId: "skill/react-patterns",
        artifactKind: "skill",
        target: "cursor",
        supportStatus: "degraded",
        renderMode: "translated-file",
        outputPath: ".cursor/rules/react-patterns.mdc",
        artifactType: "cursor-rule",
        ownershipMode: "generated-artifact",
        deleteOnUninstall: true,
        reasonCode: "cursor-rules-primary-surface",
        reason:
          "A text-only skill can be translated into a Cursor rule, but execution-oriented skill semantics are degraded.",
        selectedSource: "local:/tmp/ecc-sample",
        inputArtifacts: ["skill/react-patterns"],
      },
      {
        artifactId: "skill/full-bundle",
        artifactKind: "skill",
        target: "cursor",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        outputPath: ".cursor/rules/full-bundle.mdc",
        artifactType: "cursor-rule",
        ownershipMode: "generated-artifact",
        deleteOnUninstall: true,
        reasonCode: "skill-scripts-not-portable-to-cursor",
        reason:
          "Cursor cannot port Codex skill scripts, assets, or agent metadata into a native rule surface.",
        selectedSource: "local:/tmp/ecc-sample",
        inputArtifacts: ["skill/full-bundle"],
      },
    ],
    supportExplanations: [
      {
        artifactId: "skill/full-bundle",
        artifactKind: "skill",
        target: "cursor",
        supportStatus: "unsupported",
        renderMode: "unrenderable",
        reasonCode: "skill-scripts-not-portable-to-cursor",
        reason:
          "Cursor cannot port Codex skill scripts, assets, or agent metadata into a native rule surface.",
        plannedPaths: [".cursor/rules/full-bundle.mdc"],
        ownershipMode: "generated-artifact",
        selectedSource: "local:/tmp/ecc-sample",
        inputArtifacts: ["skill/full-bundle"],
      },
      {
        artifactId: "instruction/agents",
        artifactKind: "instruction",
        target: "codex-cli",
        supportStatus: "native",
        renderMode: "native-passthrough",
        reasonCode: "native-artifact-passthrough",
        reason: "The source artifact is already native for Codex CLI.",
        plannedPaths: ["AGENTS.md"],
        ownershipMode: "user-owned-overlay",
        selectedSource: "local:/tmp/ecc-sample",
        inputArtifacts: ["instruction/agents"],
      },
      {
        artifactId: "skill/react-patterns",
        artifactKind: "skill",
        target: "cursor",
        supportStatus: "degraded",
        renderMode: "translated-file",
        reasonCode: "cursor-rules-primary-surface",
        reason:
          "A text-only skill can be translated into a Cursor rule, but execution-oriented skill semantics are degraded.",
        plannedPaths: [".cursor/rules/react-patterns.mdc"],
        ownershipMode: "generated-artifact",
        selectedSource: "local:/tmp/ecc-sample",
        inputArtifacts: ["skill/react-patterns"],
      },
    ],
  };
}

describe("target plan report formatter", () => {
  it("prints required fields for every artifact and keeps unsupported rows visible", () => {
    const output = formatTargetPlanReport(createPlanningReport());

    expect(output).toContain("artifactId=instruction/agents");
    expect(output).toContain("target=codex-cli");
    expect(output).toContain("supportStatus=native");
    expect(output).toContain(
      "reason=The source artifact is already native for Codex CLI.",
    );
    expect(output).toContain("plannedPaths=AGENTS.md");
    expect(output).toContain("ownershipMode=user-owned-overlay");
    expect(output).toContain("artifactId=skill/full-bundle");
    expect(output).toContain("supportStatus=unsupported");
  });

  it("sorts report rows by target then supportStatus then artifactId", () => {
    const output = formatTargetPlanReport(createPlanningReport());
    const artifactLines = output
      .split("\n")
      .filter((line) => line.startsWith("artifactId="));

    expect(artifactLines).toEqual([
      "artifactId=instruction/agents target=codex-cli supportStatus=native reason=The source artifact is already native for Codex CLI. plannedPaths=AGENTS.md ownershipMode=user-owned-overlay",
      "artifactId=skill/react-patterns target=cursor supportStatus=degraded reason=A text-only skill can be translated into a Cursor rule, but execution-oriented skill semantics are degraded. plannedPaths=.cursor/rules/react-patterns.mdc ownershipMode=generated-artifact",
      "artifactId=skill/full-bundle target=cursor supportStatus=unsupported reason=Cursor cannot port Codex skill scripts, assets, or agent metadata into a native rule surface. plannedPaths=.cursor/rules/full-bundle.mdc ownershipMode=generated-artifact",
    ]);
  });
});

describe("report support command", () => {
  it("prints a human-readable support report from a planning JSON input", async () => {
    const writes: string[] = [];
    const result = await runReportSupportCommand(["--input", "plan.json"], {
      readPlanningReportFile: async () => createPlanningReport(),
      writeStdout: (output) => {
        writes.push(output);
      },
    });

    expect(result.output).toContain("Target Support Report");
    expect(result.output).toContain("artifactId=instruction/agents");
    expect(result.output).toContain("supportStatus=degraded");
    expect(result.output).toContain("supportStatus=unsupported");
    expect(writes).toEqual([`${result.output}\n`]);
  });
});
