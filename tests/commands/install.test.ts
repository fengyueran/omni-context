import { runInstallCommand } from "../../src/commands/install.js";
import type {
  LifecycleTransaction,
  ManagedInstallationState,
  TargetPlanningReport,
} from "../../src/domain/contracts/index.js";

function createPlanningReport(): TargetPlanningReport {
  return {
    schemaVersion: 1,
    generatedAt: "2026-04-21T11:00:00.000Z",
    manifestDigest: "sha256:install-command",
    targets: ["codex-cli"],
    plans: [
      {
        artifactId: "ecc-core/mcp/context7",
        artifactKind: "mcp-server",
        target: "codex-cli",
        supportStatus: "translated",
        renderMode: "translated-file",
        outputPath: ".codex/config.toml",
        artifactType: "toml-config-entry",
        ownershipMode: "generated-artifact",
        deleteOnUninstall: true,
        reasonCode: "mcp-entry-rendered-into-shared-config",
        reason: "Rendered into config.",
        selectedSource: "github:ecc-core",
        inputArtifacts: ["ecc-core/mcp/context7"],
      },
    ],
    supportExplanations: [],
  };
}

function createTransaction(
  status: LifecycleTransaction["status"],
): LifecycleTransaction {
  return {
    schemaVersion: 1,
    transactionId: "txn-command",
    createdAt: "2026-04-21T11:00:00.000Z",
    planningDigest: "sha256:install-command",
    scope: "project",
    targets: ["codex-cli"],
    rows: [
      {
        artifactId: "ecc-core/mcp/context7",
        target: "codex-cli",
        scope: "project",
        action: status === "preview" ? "create" : "update",
        outputPath: ".codex/config.toml",
        artifactType: "toml-config-entry",
        ownershipMode: "generated-artifact",
        deleteOnUninstall: true,
        reasonCode: "mcp-entry-rendered-into-shared-config",
        reason: "Rendered into config.",
        selectedSource: "github:ecc-core",
        inputArtifacts: ["ecc-core/mcp/context7"],
      },
    ],
    touchedPaths: [".codex/config.toml"],
    backupPointers: [],
    status,
    diagnostics: [],
  };
}

describe("install command", () => {
  it("defaults to preview-only mode unless --apply is present", async () => {
    const writes: string[] = [];
    const applyFlags: boolean[] = [];

    const result = await runInstallCommand(["--plan", "plan.json"], {
      readPlanningReportFile: async () => createPlanningReport(),
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      installTargetPlans: async (input) => {
        applyFlags.push(input.apply);

        return {
          transaction: createTransaction("preview"),
          state: null,
          touchedPaths: [".codex/config.toml"],
          createdBackups: [],
          applied: false,
        };
      },
      writeStdout: (output) => {
        writes.push(output);
      },
    });

    expect(applyFlags).toEqual([false]);
    expect(result.output).toContain("status=preview");
    expect(writes[0]).toContain("ownershipMode=generated-artifact");
  });

  it("passes --apply through to the application layer", async () => {
    const applyFlags: boolean[] = [];

    await runInstallCommand(["--plan", "plan.json", "--apply"], {
      readPlanningReportFile: async () => createPlanningReport(),
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      installTargetPlans: async (input) => {
        applyFlags.push(input.apply);

        return {
          transaction: createTransaction("applied"),
          state: {
            schemaVersion: 1,
            updatedAt: "2026-04-21T11:05:00.000Z",
            manifestDigest: "sha256:install-command",
            sourceDigest: "sha256:source",
            appliedPlanningDigest: "sha256:install-command",
            installations: [],
            managedArtifacts: [],
            lastSuccessfulTransaction: null,
          } as ManagedInstallationState,
          touchedPaths: [".codex/config.toml"],
          createdBackups: [],
          applied: true,
        };
      },
    });

    expect(applyFlags).toEqual([true]);
  });
});
