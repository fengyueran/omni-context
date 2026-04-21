import { runRollbackCommand } from "../../src/commands/rollback.js";
import type { LifecycleTransaction } from "../../src/domain/contracts/index.js";

function createTransaction(): LifecycleTransaction {
  return {
    schemaVersion: 1,
    transactionId: "txn-rollback",
    createdAt: "2026-04-21T13:00:00.000Z",
    planningDigest: "sha256:rollback",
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
        reason: "Rollback preview.",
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
        code: "last-successful-transaction-loaded",
        message: "Rollback anchor loaded.",
      },
    ],
  };
}

describe("rollback command", () => {
  it("defaults to preview and surfaces last successful transaction metadata", async () => {
    const result = await runRollbackCommand([], {
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      rollbackLifecycleTransaction: async (input) => {
        expect(input.apply).toBe(false);

        return {
          transaction: createTransaction(),
          applied: false,
        };
      },
    });

    expect(result.output).toContain(
      "diagnostic=last-successful-transaction-loaded",
    );
  });
});
