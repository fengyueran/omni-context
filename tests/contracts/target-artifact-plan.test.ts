import type { TargetPlanningReport } from "../../src/domain/contracts/target-artifact-plan.js";
import {
  targetRenderModes,
  targetSupportReasonCodes,
} from "../../src/domain/contracts/target-artifact-plan.js";
import { validateTargetArtifactPlan } from "../../src/domain/contracts/validators/validate-target-artifact-plan.js";

const validReportFixture: TargetPlanningReport = {
  schemaVersion: 1,
  generatedAt: "2026-04-21T04:00:00Z",
  manifestDigest: "sha256:phase-3",
  targets: ["codex-cli", "cursor"],
  plans: [
    {
      artifactId: "ecc-core/instruction/project-guide",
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
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/instruction/project-guide"],
    },
    {
      artifactId: "ecc-core/skill/react-patterns",
      artifactKind: "skill",
      target: "cursor",
      supportStatus: "unsupported",
      renderMode: "unrenderable",
      outputPath: ".cursor/rules/react-patterns.mdc",
      artifactType: "cursor-rule",
      ownershipMode: "generated-artifact",
      deleteOnUninstall: true,
      reasonCode: "skill-scripts-not-portable-to-cursor",
      reason: "Cursor cannot execute Codex skill scripts natively.",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/skill/react-patterns"],
    },
  ],
  supportExplanations: [
    {
      artifactId: "ecc-core/instruction/project-guide",
      artifactKind: "instruction",
      target: "codex-cli",
      supportStatus: "native",
      renderMode: "native-passthrough",
      reasonCode: "native-artifact-passthrough",
      reason: "The source artifact is already native for Codex CLI.",
      plannedPaths: ["AGENTS.md"],
      ownershipMode: "user-owned-overlay",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/instruction/project-guide"],
    },
    {
      artifactId: "ecc-core/skill/react-patterns",
      artifactKind: "skill",
      target: "cursor",
      supportStatus: "unsupported",
      renderMode: "unrenderable",
      reasonCode: "skill-scripts-not-portable-to-cursor",
      reason: "Cursor cannot execute Codex skill scripts natively.",
      plannedPaths: [".cursor/rules/react-patterns.mdc"],
      ownershipMode: "generated-artifact",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/skill/react-patterns"],
    },
  ],
};

describe("target artifact planning contracts", () => {
  it("exposes fixed renderMode and supportStatus enums", () => {
    expect(targetRenderModes).toEqual([
      "native-passthrough",
      "translated-file",
      "aggregated-overlay",
      "unrenderable",
    ]);
    expect(targetSupportReasonCodes).toContain(
      "skill-scripts-not-portable-to-cursor",
    );
    expect(validReportFixture.plans[0]?.supportStatus).toBe("native");
    expect(validReportFixture.plans[1]?.supportStatus).toBe("unsupported");
  });

  it("requires ownership, output, reason, and input fields on every plan", () => {
    for (const plan of validReportFixture.plans) {
      expect(plan.outputPath).not.toHaveLength(0);
      expect(plan.artifactType).not.toHaveLength(0);
      expect(plan.ownershipMode).toMatch(
        /authoritative-state|generated-artifact|user-owned-overlay/u,
      );
      expect(plan.reasonCode).not.toHaveLength(0);
      expect(plan.reason).not.toHaveLength(0);
      expect(plan.inputArtifacts.length).toBeGreaterThan(0);
    }
  });

  it("supports multiple targets and keeps deterministic sorting fields", () => {
    expect(validReportFixture.targets).toEqual(["codex-cli", "cursor"]);
    expect(
      validReportFixture.plans.map((plan) => [
        plan.target,
        plan.outputPath,
        plan.artifactId,
      ]),
    ).toEqual([
      [
        "codex-cli",
        "AGENTS.md",
        "ecc-core/instruction/project-guide",
      ],
      [
        "cursor",
        ".cursor/rules/react-patterns.mdc",
        "ecc-core/skill/react-patterns",
      ],
    ]);
  });

  it("rejects missing reasonCode, invalid renderMode, and empty outputPath", () => {
    const invalidReport = {
      ...validReportFixture,
      plans: [
        {
          ...validReportFixture.plans[0],
          reasonCode: undefined,
        },
        {
          ...validReportFixture.plans[1],
          renderMode: "legacy-overlay",
          outputPath: "",
        },
      ],
    };

    const result = validateTargetArtifactPlan(invalidReport);

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("reasonCode"),
        expect.stringContaining("renderMode"),
        expect.stringContaining("outputPath"),
      ]),
    );
  });
});
