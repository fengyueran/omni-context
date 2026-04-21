import { runUninstallCommand } from "../../src/commands/uninstall.js";
import type { LifecycleTransaction } from "../../src/domain/contracts/index.js";

function createTransaction(): LifecycleTransaction {
  return {
    schemaVersion: 1,
    transactionId: "txn-uninstall",
    createdAt: "2026-04-21T13:10:00.000Z",
    planningDigest: "sha256:uninstall",
    scope: "project",
    targets: ["codex-cli"],
    rows: [
      {
        artifactId: "ecc-core/skill/react-patterns",
        target: "codex-cli",
        scope: "project",
        action: "delete",
        outputPath: ".codex/skills/react-patterns/SKILL.md",
        artifactType: "skill-bundle",
        ownershipMode: "generated-artifact",
        deleteOnUninstall: true,
        reasonCode: "native-artifact-passthrough",
        reason: "Uninstall preview.",
        selectedSource: "github:ecc-core",
        inputArtifacts: ["ecc-core/skill/react-patterns"],
      },
    ],
    touchedPaths: [".codex/skills/react-patterns/SKILL.md"],
    backupPointers: [],
    status: "preview",
    diagnostics: [
      {
        severity: "warning",
        code: "unmanaged-overlay-preserved",
        message: "user-owned-overlay preserved",
      },
    ],
  };
}

describe("uninstall command", () => {
  it("keeps preview/apply split and preserves user-owned overlays", async () => {
    const result = await runUninstallCommand(["--apply"], {
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      uninstallManagedInstallation: async (input) => {
        expect(input.apply).toBe(true);

        return {
          transaction: createTransaction(),
          applied: true,
        };
      },
    });

    expect(result.output).toContain("diagnostic=unmanaged-overlay-preserved");
  });
});
