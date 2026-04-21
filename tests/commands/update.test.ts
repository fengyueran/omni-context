import { runUpdateCommand } from "../../src/commands/update.js";
import type { LifecycleTransaction } from "../../src/domain/contracts/index.js";

function createTransaction(): LifecycleTransaction {
  return {
    schemaVersion: 1,
    transactionId: "txn-update",
    createdAt: "2026-04-21T12:30:00.000Z",
    planningDigest: "sha256:update",
    scope: "project",
    targets: ["codex-cli"],
    rows: [
      {
        artifactId: "ecc-core/mcp/context7",
        target: "codex-cli",
        scope: "project",
        action: "update",
        outputPath: ".codex/config.toml",
        artifactType: "toml-config-entry",
        ownershipMode: "generated-artifact",
        deleteOnUninstall: true,
        reasonCode: "mcp-entry-rendered-into-shared-config",
        reason: "Update preview.",
        selectedSource: "github:ecc-core",
        inputArtifacts: ["ecc-core/mcp/context7"],
      },
    ],
    touchedPaths: [".codex/config.toml"],
    backupPointers: [],
    status: "preview",
    diagnostics: [
      {
        severity: "info",
        code: "updated-source-planning",
        message: "Sources refreshed.",
      },
    ],
  };
}

describe("update command", () => {
  it("runs preview-first and preserves update-specific diagnostics", async () => {
    const result = await runUpdateCommand(["--apply"], {
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      updateInstalledTargets: async (input) => {
        expect(input.apply).toBe(true);

        return {
          transaction: createTransaction(),
          applied: true,
        };
      },
    });

    expect(result.output).toContain("diagnostic=updated-source-planning");
  });
});
