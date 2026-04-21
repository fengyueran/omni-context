import { buildTransactionPreview } from "../../src/application/use-cases/build-transaction-preview.js";
import type {
  ManagedInstallationState,
  TargetPlanningReport,
} from "../../src/domain/contracts/index.js";

const planningReportFixture: TargetPlanningReport = {
  schemaVersion: 1,
  generatedAt: "2026-04-21T09:00:00Z",
  manifestDigest: "sha256:phase-4-plan",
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
      artifactId: "ecc-core/mcp/context7",
      artifactKind: "mcp-server",
      target: "codex-cli",
      supportStatus: "translated",
      renderMode: "translated-file",
      outputPath: ".codex/config.toml",
      artifactType: "codex-config",
      ownershipMode: "generated-artifact",
      deleteOnUninstall: true,
      reasonCode: "mcp-entry-rendered-into-shared-config",
      reason: "The MCP entry is rendered into shared Codex config.",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/mcp/context7"],
    },
    {
      artifactId: "ecc-core/instruction/cursor-guide",
      artifactKind: "instruction",
      target: "cursor",
      supportStatus: "translated",
      renderMode: "translated-file",
      outputPath: ".cursor/rules/project-guide.mdc",
      artifactType: "cursor-rule",
      ownershipMode: "generated-artifact",
      deleteOnUninstall: true,
      reasonCode: "cursor-rules-primary-surface",
      reason: "Cursor uses project rules as its primary instruction surface.",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/instruction/cursor-guide"],
    },
  ],
  supportExplanations: [],
};

const managedStateFixture: ManagedInstallationState = {
  schemaVersion: 1,
  updatedAt: "2026-04-21T08:45:00Z",
  manifestDigest: "sha256:phase-4-plan",
  sourceDigest: "sha256:source-phase-4",
  appliedPlanningDigest: "sha256:old-plan",
  installations: [],
  managedArtifacts: [
    {
      artifactId: "ecc-core/instruction/project-guide",
      target: "codex-cli",
      scope: "project",
      outputPath: "AGENTS.md",
      artifactType: "instruction-file",
      ownershipMode: "user-owned-overlay",
      deleteOnUninstall: false,
      reasonCode: "native-artifact-passthrough",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/instruction/project-guide"],
      lastAppliedTransactionId: "txn-0001",
    },
    {
      artifactId: "ecc-core/mcp/context7",
      target: "codex-cli",
      scope: "project",
      outputPath: ".codex/config.toml",
      artifactType: "legacy-codex-config",
      ownershipMode: "generated-artifact",
      deleteOnUninstall: true,
      reasonCode: "mcp-entry-rendered-into-shared-config",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/mcp/context7"],
      lastAppliedTransactionId: "txn-0001",
    },
    {
      artifactId: "ecc-core/skill/legacy",
      target: "cursor",
      scope: "project",
      outputPath: ".cursor/rules/legacy.mdc",
      artifactType: "cursor-rule",
      ownershipMode: "generated-artifact",
      deleteOnUninstall: true,
      reasonCode: "unsupported-target-artifact",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/skill/legacy"],
      lastAppliedTransactionId: "txn-0001",
    },
    {
      artifactId: "ecc-core/instruction/overlay-only",
      target: "cursor",
      scope: "project",
      outputPath: "AGENTS.md",
      artifactType: "instruction-file",
      ownershipMode: "user-owned-overlay",
      deleteOnUninstall: false,
      reasonCode: "cursor-root-agents-is-unscoped",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/instruction/overlay-only"],
      lastAppliedTransactionId: "txn-0001",
    },
  ],
  lastSuccessfulTransaction: {
    transactionId: "txn-0001",
    appliedAt: "2026-04-21T08:45:00Z",
    planningDigest: "sha256:old-plan",
    scope: "project",
    targets: ["codex-cli", "cursor"],
  },
};

describe("buildTransactionPreview", () => {
  it("sorts preview rows by target, outputPath, and artifactId", () => {
    const preview = buildTransactionPreview({
      report: planningReportFixture,
      transactionId: "txn-preview-0002",
      createdAt: "2026-04-21T09:05:00Z",
      state: managedStateFixture,
    });

    expect(
      preview.rows.map((row) => [row.target, row.outputPath, row.artifactId]),
    ).toEqual([
      ["codex-cli", ".codex/config.toml", "ecc-core/mcp/context7"],
      ["codex-cli", "AGENTS.md", "ecc-core/instruction/project-guide"],
      ["cursor", ".cursor/rules/legacy.mdc", "ecc-core/skill/legacy"],
      [
        "cursor",
        ".cursor/rules/project-guide.mdc",
        "ecc-core/instruction/cursor-guide",
      ],
    ]);
  });

  it("classifies create, update, delete, and keep while preserving reasonCode and selectedSource", () => {
    const preview = buildTransactionPreview({
      report: planningReportFixture,
      transactionId: "txn-preview-0002",
      createdAt: "2026-04-21T09:05:00Z",
      state: managedStateFixture,
    });

    expect(preview.rows.map((row) => row.action)).toEqual([
      "update",
      "keep",
      "delete",
      "create",
    ]);
    expect(preview.rows[0]?.reasonCode).toBe(
      "mcp-entry-rendered-into-shared-config",
    );
    expect(preview.rows[0]?.selectedSource).toBe("github:ecc-core");
    expect(preview.previousTransactionId).toBe("txn-0001");
  });

  it("only creates delete rows for artifacts that are safe to remove", () => {
    const preview = buildTransactionPreview({
      report: planningReportFixture,
      transactionId: "txn-preview-0002",
      createdAt: "2026-04-21T09:05:00Z",
      state: managedStateFixture,
    });

    expect(
      preview.rows
        .filter((row) => row.action === "delete")
        .map((row) => row.outputPath),
    ).toEqual([".cursor/rules/legacy.mdc"]);
    expect(preview.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "unmanaged-overlay-preserved",
          path: "AGENTS.md",
        }),
      ]),
    );
  });
});
