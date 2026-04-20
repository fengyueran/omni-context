import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { runOmniContextCli } from "../../src/cli/run-omni-context.js";

describe("omni-context CLI router", () => {
  it("declares the omni-context bin metadata and launcher wiring", async () => {
    const packageJsonPath = join(process.cwd(), "package.json");
    const launcherPath = join(process.cwd(), "bin", "omni-context.js");
    const packageJson = JSON.parse(
      await readFile(packageJsonPath, "utf8"),
    ) as {
      bin?: Record<string, string>;
    };
    const launcherSource = await readFile(launcherPath, "utf8");

    expect(packageJson.bin).toEqual({
      "omni-context": "./bin/omni-context.js",
    });
    expect(launcherSource.startsWith("#!/usr/bin/env node")).toBe(true);
    expect(launcherSource).toContain("runOmniContextCli");
    expect(launcherSource).toContain("process.argv.slice(2)");
  });

  it("routes import local to the Phase 2 local handler and returns zero", async () => {
    const calls: string[][] = [];
    const writes: string[] = [];

    const exitCode = await runOmniContextCli(
      ["import", "local", "--path", "/tmp/local-source", "--output", "report.json"],
      {
        runImportLocalCommand: async (argv) => {
          calls.push(argv);
          return {
            output: "local",
            report: {} as never,
          };
        },
        writeStdout: (output) => {
          writes.push(output);
        },
      },
    );

    expect(exitCode).toBe(0);
    expect(calls).toEqual([["--path", "/tmp/local-source", "--output", "report.json"]]);
    expect(writes).toEqual([]);
  });

  it("routes import github to the Phase 2 GitHub handler and returns zero", async () => {
    const calls: string[][] = [];

    const exitCode = await runOmniContextCli(
      ["import", "github", "--repo", "owner/repo", "--ref", "main"],
      {
        runImportGithubCommand: async (argv) => {
          calls.push(argv);
          return {
            output: "github",
            report: {} as never,
          };
        },
      },
    );

    expect(exitCode).toBe(0);
    expect(calls).toEqual([["--repo", "owner/repo", "--ref", "main"]]);
  });

  it("routes resolve conflicts to the Phase 2 resolve handler and returns zero", async () => {
    const calls: string[][] = [];

    const exitCode = await runOmniContextCli(
      ["resolve", "conflicts", "--input", "report.json"],
      {
        runResolveConflictsCommand: async (argv) => {
          calls.push(argv);
          return {
            output: "resolved",
            report: {} as never,
            result: {} as never,
            userDecisions: [],
          };
        },
      },
    );

    expect(exitCode).toBe(0);
    expect(calls).toEqual([["--input", "report.json"]]);
  });

  it("prints usage and returns one for missing or unknown command tuples", async () => {
    const writes: string[] = [];

    const missingExitCode = await runOmniContextCli([], {
      writeStdout: (output) => {
        writes.push(output);
      },
    });
    const unknownExitCode = await runOmniContextCli(["import", "unknown"], {
      writeStdout: (output) => {
        writes.push(output);
      },
    });

    expect(missingExitCode).toBe(1);
    expect(unknownExitCode).toBe(1);
    expect(writes[0]).toContain("import local");
    expect(writes[0]).toContain("import github");
    expect(writes[0]).toContain("resolve conflicts");
    expect(writes[1]).toContain("import local");
    expect(writes[1]).toContain("import github");
    expect(writes[1]).toContain("resolve conflicts");
  });
});
