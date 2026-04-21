import type { ArtifactNode } from "../../../src/domain/contracts/index.js";
import {
  mapCodexSupport,
  planCodexArtifacts,
} from "../../../src/target-adapters/codex-cli/index.js";

function createArtifactNode(
  overrides: Partial<ArtifactNode> & Pick<ArtifactNode, "id" | "kind">,
): ArtifactNode {
  return {
    id: overrides.id,
    kind: overrides.kind,
    targets: overrides.targets ?? [
      {
        target: "codex-cli",
        supportStatus: "native",
      },
    ],
    payload: overrides.payload ?? {},
    provenance: overrides.provenance ?? {
      sourceProvider: "github",
      sourceRef: "ecc-core",
    },
  };
}

describe("codex target adapter", () => {
  it("maps AGENTS instructions to native passthrough when source path is AGENTS.md", () => {
    const artifact = createArtifactNode({
      id: "instruction/project-guide",
      kind: "instruction",
      payload: {
        path: "AGENTS.md",
      },
      provenance: {
        sourceProvider: "github",
        sourceRef: "ecc-core",
        importedFrom: "AGENTS.md",
      },
    });

    const result = mapCodexSupport(artifact);

    expect(result.supportStatus).toBe("native");
    expect(result.renderMode).toBe("native-passthrough");
    expect(result.outputPath).toBe("AGENTS.md");
  });

  it("maps skills to .codex/skills/<slug>/SKILL.md and keeps bundle semantics", () => {
    const artifact = createArtifactNode({
      id: "skill/react-patterns",
      kind: "skill",
      payload: {
        path: "skills/react-patterns/SKILL.md",
      },
      provenance: {
        sourceProvider: "github",
        sourceRef: "ecc-core",
        importedFrom: "skills/react-patterns/SKILL.md",
      },
    });

    const result = mapCodexSupport(artifact);

    expect(result.outputPath).toBe(".codex/skills/react-patterns/SKILL.md");
    expect(result.supportStatus).toBe("native");
    expect(result.reasonCode).toBe("native-artifact-passthrough");
  });

  it("maps mcp-server artifacts into .codex/config.toml as translated entries", () => {
    const artifact = createArtifactNode({
      id: "mcp-server/context7",
      kind: "mcp-server",
      payload: {
        path: "mcp-configs/context7.json",
      },
    });

    const result = mapCodexSupport(artifact);

    expect(result.outputPath).toBe(".codex/config.toml");
    expect(result.supportStatus).toBe("translated");
    expect(result.reasonCode).toBe("mcp-entry-rendered-into-shared-config");
  });

  it("marks command and agent artifacts as unsupported with fixed reason codes", () => {
    const commandArtifact = createArtifactNode({
      id: "command/review",
      kind: "command",
    });
    const agentArtifact = createArtifactNode({
      id: "agent/planner",
      kind: "agent",
    });

    expect(mapCodexSupport(commandArtifact)).toMatchObject({
      supportStatus: "unsupported",
      reasonCode: "no-native-surface-for-command",
    });
    expect(mapCodexSupport(agentArtifact)).toMatchObject({
      supportStatus: "unsupported",
      reasonCode: "no-portable-surface-for-agent",
    });
  });

  it("builds codex plans with exact ownership and deleteOnUninstall values", () => {
    const plans = planCodexArtifacts([
      createArtifactNode({
        id: "instruction/project-guide",
        kind: "instruction",
        payload: { path: "AGENTS.md" },
        provenance: {
          sourceProvider: "github",
          sourceRef: "ecc-core",
          importedFrom: "AGENTS.md",
        },
      }),
      createArtifactNode({
        id: "template/codex-config",
        kind: "template",
        payload: { path: ".codex/config.toml" },
        provenance: {
          sourceProvider: "github",
          sourceRef: "ecc-core",
          importedFrom: ".codex/config.toml",
        },
      }),
      createArtifactNode({
        id: "skill/react-patterns",
        kind: "skill",
        payload: { path: "skills/react-patterns/SKILL.md" },
        provenance: {
          sourceProvider: "github",
          sourceRef: "ecc-core",
          importedFrom: "skills/react-patterns/SKILL.md",
        },
      }),
      createArtifactNode({
        id: "command/review",
        kind: "command",
      }),
    ]);

    expect(plans).toHaveLength(4);
    expect(plans.find((plan) => plan.outputPath === "AGENTS.md")).toMatchObject(
      {
        ownershipMode: "user-owned-overlay",
        deleteOnUninstall: false,
      },
    );
    expect(
      plans.find((plan) => plan.outputPath === ".codex/config.toml"),
    ).toMatchObject({
      ownershipMode: "generated-artifact",
      deleteOnUninstall: false,
    });
    expect(
      plans.find(
        (plan) => plan.outputPath === ".codex/skills/react-patterns/SKILL.md",
      ),
    ).toMatchObject({
      ownershipMode: "generated-artifact",
      deleteOnUninstall: true,
    });
    expect(
      plans.find((plan) => plan.artifactId === "command/review"),
    ).toMatchObject({
      supportStatus: "unsupported",
      reasonCode: "no-native-surface-for-command",
    });
  });

  it("attaches project-trust-required to project-scoped codex config plans", () => {
    const artifact = createArtifactNode({
      id: "mcp-server/context7",
      kind: "mcp-server",
      payload: {
        path: "mcp-configs/context7.json",
      },
    });

    const result = mapCodexSupport(artifact, {
      trustRequired: true,
    });

    expect(result.reason).toContain("project trust");
    expect(result.additionalReasonCodes).toContain("project-trust-required");
  });
});
