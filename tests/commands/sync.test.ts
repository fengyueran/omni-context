import { runSyncCommand } from "../../src/commands/sync.js";
import type { LifecycleTransaction } from "../../src/domain/contracts/index.js";

function createTransaction(code: string): LifecycleTransaction {
  return {
    schemaVersion: 1,
    transactionId: "txn-sync",
    createdAt: "2026-04-21T12:20:00.000Z",
    planningDigest: "sha256:sync",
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
        reason: "Sync preview.",
        selectedSource: "github:ecc-core",
        inputArtifacts: ["ecc-core/mcp/context7"],
      },
    ],
    touchedPaths: [".codex/config.toml"],
    backupPointers: [],
    status: "preview",
    diagnostics: [
      {
        severity: "warning",
        code,
        message: "Drift detected.",
      },
    ],
  };
}

describe("sync command", () => {
  it("keeps dry-run as the default and renders drift diagnostics", async () => {
    const writes: string[] = [];
    const applyFlags: boolean[] = [];

    const result = await runSyncCommand([], {
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      syncInstalledTargets: async (input) => {
        applyFlags.push(input.apply);

        return {
          transaction: createTransaction("managed-path-drifted"),
          applied: false,
        };
      },
      writeStdout: (output) => {
        writes.push(output);
      },
    });

    expect(applyFlags).toEqual([false]);
    expect(result.output).toContain("status=preview");
    expect(writes[0]).toContain("diagnostic=managed-path-drifted");
  });
});
