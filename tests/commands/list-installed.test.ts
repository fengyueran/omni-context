import { runListInstalledCommand } from "../../src/commands/list/installed.js";
import type { ManagedInstallationState } from "../../src/domain/contracts/index.js";

function createState(scope: "project" | "global"): ManagedInstallationState {
  return {
    schemaVersion: 1,
    updatedAt: "2026-04-21T11:20:00.000Z",
    manifestDigest: "sha256:list-installed",
    sourceDigest: "sha256:source",
    appliedPlanningDigest: "sha256:list-installed",
    installations: [
      {
        moduleId: scope === "project" ? "ecc-core" : "cursor-pack",
        sourceRef:
          scope === "project" ? "github:ecc-core" : "local:/tmp/cursor-pack",
        versionDigest: "sha256:list-installed",
        scope,
        targets: scope === "project" ? ["codex-cli"] : ["cursor"],
        status: "installed",
        planningDigest: "sha256:list-installed",
        installedArtifacts: ["artifact/one"],
      },
    ],
    managedArtifacts: [],
    lastSuccessfulTransaction: null,
  };
}

describe("list installed command", () => {
  it("filters installed module status by scope and target", async () => {
    const writes: string[] = [];

    const result = await runListInstalledCommand(
      ["--scope", "project", "--target", "codex-cli"],
      {
        createManagedStateStoreForScope: async ({ scope }) =>
          ({
            close() {},
            loadManagedInstallationState: async () => createState(scope),
          }) as never,
      },
    );

    expect(result.output).toContain("module=ecc-core");
    expect(result.output).toContain("source=github:ecc-core");
    expect(result.output).toContain("status=installed");
    expect(result.output).toContain("scope=project");

    await runListInstalledCommand(["--scope", "all", "--json"], {
      createManagedStateStoreForScope: async ({ scope }) =>
        ({
          close() {},
          loadManagedInstallationState: async () => createState(scope),
        }) as never,
      writeStdout: (output) => {
        writes.push(output);
      },
    });

    expect(writes[0]).toContain('"moduleId": "cursor-pack"');
  });
});
