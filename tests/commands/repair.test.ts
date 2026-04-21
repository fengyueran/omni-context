import { runRepairCommand } from "../../src/commands/repair.js";
import type { LifecycleTransaction } from "../../src/domain/contracts/index.js";

function createTransaction(): LifecycleTransaction {
  return {
    schemaVersion: 1,
    transactionId: "txn-repair",
    createdAt: "2026-04-21T13:05:00.000Z",
    planningDigest: "sha256:repair",
    scope: "project",
    targets: ["cursor"],
    rows: [
      {
        artifactId: "ecc-core/rule/project-guide",
        target: "cursor",
        scope: "project",
        action: "update",
        outputPath: ".cursor/rules/project-guide.mdc",
        artifactType: "cursor-rule",
        ownershipMode: "generated-artifact",
        deleteOnUninstall: true,
        reasonCode: "cursor-rules-primary-surface",
        reason: "Repair preview.",
        selectedSource: "github:ecc-core",
        inputArtifacts: ["ecc-core/rule/project-guide"],
      },
    ],
    touchedPaths: [".cursor/rules/project-guide.mdc"],
    backupPointers: [],
    status: "preview",
    diagnostics: [
      {
        severity: "info",
        code: "user-owned-overlay",
        message: "Overlay preserved.",
      },
    ],
  };
}

describe("repair command", () => {
  it("preserves preview-first semantics and emits overlay-safe diagnostics", async () => {
    const result = await runRepairCommand([], {
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      repairManagedInstallation: async (input) => {
        expect(input.apply).toBe(false);

        return {
          transaction: createTransaction(),
          applied: false,
        };
      },
    });

    expect(result.output).toContain("diagnostic=user-owned-overlay");
  });
});
