import {
  createTargetPlanningInputFromResolvedLockfile,
  generateTargetPlans,
} from "../../src/application/use-cases/generate-target-plans.js";
import type {
  ArtifactNode,
  EffectiveConfigView,
  ResolutionDecision,
  ResolvedLockfile,
  TargetArtifactPlan,
  TargetPlanningInput,
  TargetSupportExplanation,
} from "../../src/domain/contracts/index.js";

const resolvedGraph: ArtifactNode[] = [
  {
    id: "instruction/project-guide",
    kind: "instruction",
    targets: [
      { target: "codex-cli", supportStatus: "native" },
      { target: "cursor", supportStatus: "translated" },
    ],
    payload: { path: "AGENTS.md" },
    provenance: {
      sourceProvider: "github",
      sourceRef: "ecc-core",
    },
  },
];

const effectiveConfig: EffectiveConfigView[] = [
  {
    generatedAt: "2026-04-21T05:00:00Z",
    target: "codex-cli",
    entries: [],
  },
];

const supportOutcomes: ResolutionDecision[] = [
  {
    artifactId: "instruction/project-guide",
    target: "codex-cli",
    scopeChain: ["global"],
    selectedSource: "github:ecc-core",
    overriddenBy: [],
    status: "native",
    risk: "none",
  },
];

const planningInput: TargetPlanningInput = {
  resolvedGraph,
  effectiveConfig,
  supportOutcomes,
  ownershipClaims: [
    {
      path: "AGENTS.md",
      owner: "omni-context",
      mode: "user-owned-overlay",
      deleteOnUninstall: false,
    },
  ],
  targetFilter: ["codex-cli", "cursor"],
};

function createPlan(
  input: Partial<TargetArtifactPlan> &
    Pick<TargetArtifactPlan, "artifactId" | "target">,
): TargetArtifactPlan {
  return {
    artifactId: input.artifactId,
    artifactKind: input.artifactKind ?? "instruction",
    target: input.target,
    supportStatus: input.supportStatus ?? "translated",
    renderMode: input.renderMode ?? "translated-file",
    outputPath: input.outputPath ?? "AGENTS.md",
    artifactType: input.artifactType ?? "instruction-file",
    ownershipMode: input.ownershipMode ?? "generated-artifact",
    deleteOnUninstall: input.deleteOnUninstall ?? false,
    reasonCode: input.reasonCode ?? "unsupported-target-artifact",
    reason: input.reason ?? "planned for testing",
    selectedSource: input.selectedSource ?? "fixture:ecc-core",
    inputArtifacts: input.inputArtifacts ?? [input.artifactId],
  };
}

function createExplanation(
  input: Partial<TargetSupportExplanation> &
    Pick<TargetSupportExplanation, "artifactId" | "target">,
): TargetSupportExplanation {
  return {
    artifactId: input.artifactId,
    artifactKind: input.artifactKind ?? "instruction",
    target: input.target,
    supportStatus: input.supportStatus ?? "translated",
    renderMode: input.renderMode ?? "translated-file",
    reasonCode: input.reasonCode ?? "unsupported-target-artifact",
    reason: input.reason ?? "planned for testing",
    plannedPaths: input.plannedPaths ?? ["AGENTS.md"],
    ownershipMode: input.ownershipMode ?? "generated-artifact",
    selectedSource: input.selectedSource ?? "fixture:ecc-core",
    inputArtifacts: input.inputArtifacts ?? [input.artifactId],
  };
}

describe("generateTargetPlans", () => {
  it("sorts report rows deterministically by target, outputPath, and artifactId", async () => {
    const report = await generateTargetPlans(
      {
        planningInput,
        manifestDigest: "sha256:planning",
        generatedAt: "2026-04-21T05:30:00Z",
      },
      {
        planners: {
          "codex-cli": async () => ({
            plans: [
              createPlan({
                artifactId: "instruction/zeta",
                target: "codex-cli",
                outputPath: "docs/AGENTS.md",
              }),
              createPlan({
                artifactId: "instruction/alpha",
                target: "codex-cli",
                outputPath: "AGENTS.md",
              }),
            ],
            supportExplanations: [
              createExplanation({
                artifactId: "instruction/zeta",
                target: "codex-cli",
              }),
              createExplanation({
                artifactId: "instruction/alpha",
                target: "codex-cli",
              }),
            ],
          }),
          cursor: async () => ({
            plans: [
              createPlan({
                artifactId: "instruction/beta",
                target: "cursor",
                outputPath: ".cursor/rules/beta.mdc",
              }),
            ],
            supportExplanations: [
              createExplanation({
                artifactId: "instruction/beta",
                target: "cursor",
              }),
            ],
          }),
        },
      },
    );

    expect(
      report.plans.map((plan) => [
        plan.target,
        plan.outputPath,
        plan.artifactId,
      ]),
    ).toEqual([
      ["codex-cli", "AGENTS.md", "instruction/alpha"],
      ["codex-cli", "docs/AGENTS.md", "instruction/zeta"],
      ["cursor", ".cursor/rules/beta.mdc", "instruction/beta"],
    ]);
  });

  it("executes only planners requested by targetFilter", async () => {
    const cursorPlanner = vi.fn(async () => ({
      plans: [
        createPlan({
          artifactId: "instruction/cursor-only",
          target: "cursor",
          outputPath: ".cursor/rules/cursor-only.mdc",
        }),
      ],
      supportExplanations: [
        createExplanation({
          artifactId: "instruction/cursor-only",
          target: "cursor",
        }),
      ],
    }));

    const codexPlanner = vi.fn(async () => ({
      plans: [
        createPlan({
          artifactId: "instruction/codex-only",
          target: "codex-cli",
        }),
      ],
      supportExplanations: [
        createExplanation({
          artifactId: "instruction/codex-only",
          target: "codex-cli",
        }),
      ],
    }));

    const report = await generateTargetPlans(
      {
        planningInput: {
          ...planningInput,
          targetFilter: ["cursor"],
        },
        manifestDigest: "sha256:cursor",
        generatedAt: "2026-04-21T05:35:00Z",
      },
      {
        planners: {
          "codex-cli": codexPlanner,
          cursor: cursorPlanner,
        },
      },
    );

    expect(codexPlanner).not.toHaveBeenCalled();
    expect(cursorPlanner).toHaveBeenCalledTimes(1);
    expect(report.targets).toEqual(["cursor"]);
    expect(report.plans).toHaveLength(1);
    expect(report.plans[0]?.target).toBe("cursor");
  });

  it("preserves multiple targets in the same planning report", async () => {
    const report = await generateTargetPlans(
      {
        planningInput,
        manifestDigest: "sha256:multi-target",
        generatedAt: "2026-04-21T05:40:00Z",
      },
      {
        planners: {
          "codex-cli": async () => ({
            plans: [
              createPlan({
                artifactId: "instruction/codex",
                target: "codex-cli",
              }),
            ],
            supportExplanations: [
              createExplanation({
                artifactId: "instruction/codex",
                target: "codex-cli",
              }),
            ],
          }),
          cursor: async () => ({
            plans: [
              createPlan({
                artifactId: "instruction/cursor",
                target: "cursor",
                outputPath: ".cursor/rules/cursor.mdc",
              }),
            ],
            supportExplanations: [
              createExplanation({
                artifactId: "instruction/cursor",
                target: "cursor",
              }),
            ],
          }),
        },
      },
    );

    expect(report.targets).toEqual(["codex-cli", "cursor"]);
    expect(new Set(report.plans.map((plan) => plan.target))).toEqual(
      new Set(["codex-cli", "cursor"]),
    );
  });

  it("keeps unsupported artifacts in the report instead of filtering them out", async () => {
    const report = await generateTargetPlans(
      {
        planningInput,
        manifestDigest: "sha256:unsupported",
        generatedAt: "2026-04-21T05:45:00Z",
      },
      {
        planners: {
          cursor: async () => ({
            plans: [
              createPlan({
                artifactId: "skill/react-patterns",
                target: "cursor",
                supportStatus: "unsupported",
                renderMode: "unrenderable",
                outputPath: ".cursor/rules/react-patterns.mdc",
                reasonCode: "skill-scripts-not-portable-to-cursor",
              }),
            ],
            supportExplanations: [
              createExplanation({
                artifactId: "skill/react-patterns",
                target: "cursor",
                supportStatus: "unsupported",
                renderMode: "unrenderable",
                reasonCode: "skill-scripts-not-portable-to-cursor",
              }),
            ],
          }),
        },
      },
    );

    expect(report.plans).toHaveLength(1);
    expect(report.plans[0]?.supportStatus).toBe("unsupported");
    expect(report.supportExplanations[0]?.supportStatus).toBe("unsupported");
  });
});

describe("createTargetPlanningInputFromResolvedLockfile", () => {
  it("builds planning input from a resolved lockfile without file I/O", () => {
    const lockfile: ResolvedLockfile = {
      schemaVersion: 1,
      generatedAt: "2026-04-21T05:00:00Z",
      manifestDigest: "sha256:lockfile",
      resolverVersion: "0.1.0",
      resolvedGraph,
      effectiveConfig,
      supportOutcomes,
      ownershipClaims: [
        {
          path: "AGENTS.md",
          owner: "omni-context",
          mode: "user-owned-overlay",
          deleteOnUninstall: false,
        },
      ],
    };

    const result = createTargetPlanningInputFromResolvedLockfile(lockfile);

    expect(result).toEqual({
      resolvedGraph,
      effectiveConfig,
      supportOutcomes,
      ownershipClaims: lockfile.ownershipClaims,
      targetFilter: ["codex-cli", "cursor"],
    });
  });
});
