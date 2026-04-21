import { runDoctorCommand } from "../../src/commands/doctor.js";

describe("doctor command", () => {
  it("supports text and --json output with project trust diagnostics", async () => {
    const writes: string[] = [];

    const textResult = await runDoctorCommand([], {
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      runLifecycleDoctor: async () => ({
        scope: "project",
        targetFilter: ["codex-cli"],
        environment: [
          {
            severity: "info",
            code: "managed-state-loaded",
            message: "Loaded",
          },
        ],
        trust: [
          {
            severity: "warning",
            code: "project-trust-required",
            message: "Needs trust",
            path: ".codex/config.toml",
          },
        ],
        drift: [],
        ownership: [],
        support: [],
      }),
    });

    expect(textResult.output).toContain("project-trust-required");

    await runDoctorCommand(["--json"], {
      createManagedStateStoreForScope: async () =>
        ({
          close() {},
        }) as never,
      runLifecycleDoctor: async () => ({
        scope: "project",
        targetFilter: ["codex-cli"],
        environment: [],
        trust: [],
        drift: [],
        ownership: [],
        support: [],
      }),
      writeStdout: (output) => {
        writes.push(output);
      },
    });

    expect(writes[0]).toContain('"scope": "project"');
  });
});
