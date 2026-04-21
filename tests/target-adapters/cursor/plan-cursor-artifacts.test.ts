import type { ArtifactNode } from "../../../src/domain/contracts/index.js";
import {
  mapCursorSupport,
  planCursorArtifacts,
} from "../../../src/target-adapters/cursor/index.js";

function createArtifactNode(
  overrides: Partial<ArtifactNode> & Pick<ArtifactNode, "id" | "kind">,
): ArtifactNode {
  return {
    id: overrides.id,
    kind: overrides.kind,
    targets: overrides.targets ?? [
      {
        target: "cursor",
        supportStatus: "translated",
      },
    ],
    payload: overrides.payload ?? {},
    provenance: overrides.provenance ?? {
      sourceProvider: "github",
      sourceRef: "ecc-core",
    },
  };
}

describe("cursor target adapter", () => {
  it("maps instructions to .cursor/rules/<slug>.mdc as translated rules by default", () => {
    const artifact = createArtifactNode({
      id: "instruction/project-guide",
      kind: "instruction",
      payload: {
        path: "instructions/project-guide.md",
      },
    });

    const result = mapCursorSupport(artifact);

    expect(result.outputPath).toBe(".cursor/rules/project-guide.mdc");
    expect(result.supportStatus).toBe("translated");
    expect(result.reasonCode).toBe("cursor-rules-primary-surface");
  });

  it("allows native passthrough for root AGENTS.md while keeping the unscoped warning", () => {
    const artifact = createArtifactNode({
      id: "instruction/agents",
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

    const result = mapCursorSupport(artifact);

    expect(result.outputPath).toBe("AGENTS.md");
    expect(result.supportStatus).toBe("native");
    expect(result.renderMode).toBe("native-passthrough");
    expect(result.reasonCode).toBe("cursor-root-agents-is-unscoped");
  });

  it("maps text-only skills to degraded Cursor rules", () => {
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

    const result = mapCursorSupport(artifact);

    expect(result.outputPath).toBe(".cursor/rules/react-patterns.mdc");
    expect(result.supportStatus).toBe("degraded");
    expect(result.renderMode).toBe("translated-file");
  });

  it("marks skills with scripts assets or agents as unsupported", () => {
    const artifact = createArtifactNode({
      id: "skill/full-bundle",
      kind: "skill",
      payload: {
        path: "skills/full-bundle/SKILL.md",
        scripts: ["scripts/setup.sh"],
        assets: ["assets/diagram.png"],
        agents: ["agents/openai.yaml"],
      },
    });

    const result = mapCursorSupport(artifact);

    expect(result.outputPath).toBe(".cursor/rules/full-bundle.mdc");
    expect(result.supportStatus).toBe("unsupported");
    expect(result.reasonCode).toBe("skill-scripts-not-portable-to-cursor");
  });

  it("maps mcp-server artifacts into .cursor/mcp.json", () => {
    const artifact = createArtifactNode({
      id: "mcp-server/context7",
      kind: "mcp-server",
      payload: {
        path: "mcp-configs/context7.json",
      },
    });

    const result = mapCursorSupport(artifact);

    expect(result.outputPath).toBe(".cursor/mcp.json");
    expect(result.supportStatus).toBe("translated");
    expect(result.reasonCode).toBe("mcp-entry-rendered-into-json");
  });

  it("builds cursor plans with exact ownership deleteOnUninstall and unsupported visibility", () => {
    const plans = planCursorArtifacts([
      createArtifactNode({
        id: "instruction/project-guide",
        kind: "instruction",
        payload: {
          path: "instructions/project-guide.md",
        },
      }),
      createArtifactNode({
        id: "instruction/agents",
        kind: "instruction",
        payload: {
          path: "AGENTS.md",
        },
        provenance: {
          sourceProvider: "github",
          sourceRef: "ecc-core",
          importedFrom: "AGENTS.md",
        },
      }),
      createArtifactNode({
        id: "mcp-server/context7",
        kind: "mcp-server",
        payload: {
          path: "mcp-configs/context7.json",
        },
      }),
      createArtifactNode({
        id: "skill/full-bundle",
        kind: "skill",
        payload: {
          path: "skills/full-bundle/SKILL.md",
          scripts: ["scripts/setup.sh"],
        },
      }),
    ]);

    expect(
      plans.find(
        (plan) => plan.outputPath === ".cursor/rules/project-guide.mdc",
      ),
    ).toMatchObject({
      ownershipMode: "generated-artifact",
      deleteOnUninstall: true,
      supportStatus: "translated",
    });
    expect(plans.find((plan) => plan.outputPath === "AGENTS.md")).toMatchObject(
      {
        ownershipMode: "user-owned-overlay",
        deleteOnUninstall: false,
        supportStatus: "native",
      },
    );
    expect(
      plans.find((plan) => plan.outputPath === ".cursor/mcp.json"),
    ).toMatchObject({
      ownershipMode: "generated-artifact",
      deleteOnUninstall: false,
      supportStatus: "translated",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["mcp-server/context7"],
    });
    expect(
      plans.find((plan) => plan.artifactId === "skill/full-bundle"),
    ).toMatchObject({
      outputPath: ".cursor/rules/full-bundle.mdc",
      supportStatus: "unsupported",
      reasonCode: "skill-scripts-not-portable-to-cursor",
    });
  });
});
