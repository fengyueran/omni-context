import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { runOmniContextCli } from "../../src/cli/run-omni-context.js";

const localImportFixtureRoot = fileURLToPath(
  new URL("../fixtures/local-import/ecc-sample", import.meta.url),
);

interface CompletedProcess {
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

async function runCliProcess(argv: string[]): Promise<CompletedProcess> {
  return await new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [join(process.cwd(), "bin/omni-context.js"), ...argv],
      {
        cwd: process.cwd(),
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk: Buffer | string) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer | string) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (exitCode) => {
      resolve({
        exitCode,
        stdout,
        stderr,
      });
    });
  });
}

describe("omni-context CLI router", () => {
  it("declares the omni-context bin metadata and launcher wiring", async () => {
    const packageJsonPath = join(process.cwd(), "package.json");
    const launcherPath = join(process.cwd(), "bin", "omni-context.js");
    const packageJson = JSON.parse(await readFile(packageJsonPath, "utf8")) as {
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
      [
        "import",
        "local",
        "--path",
        "/tmp/local-source",
        "--output",
        "report.json",
      ],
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
    expect(calls).toEqual([
      ["--path", "/tmp/local-source", "--output", "report.json"],
    ]);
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

  it("routes generate targets to the Phase 3 planning handler and returns zero", async () => {
    const calls: string[][] = [];

    const exitCode = await runOmniContextCli(
      ["generate", "targets", "--input", "report.json", "--target", "all"],
      {
        runGenerateTargetsCommand: async (argv) => {
          calls.push(argv);
          return {
            output: "{}",
            report: {} as never,
            userDecisions: [],
            planningReport: {} as never,
          };
        },
      },
    );

    expect(exitCode).toBe(0);
    expect(calls).toEqual([["--input", "report.json", "--target", "all"]]);
  });

  it("routes report support to the Phase 3 support handler and returns zero", async () => {
    const calls: string[][] = [];

    const exitCode = await runOmniContextCli(
      ["report", "support", "--input", "plan.json"],
      {
        runReportSupportCommand: async (argv) => {
          calls.push(argv);
          return {
            output: "report",
            planningReport: {} as never,
          };
        },
      },
    );

    expect(exitCode).toBe(0);
    expect(calls).toEqual([["--input", "plan.json"]]);
  });

  it("routes install and sync lifecycle commands while keeping preview-first parsing", async () => {
    const installCalls: string[][] = [];
    const syncCalls: string[][] = [];

    const installExitCode = await runOmniContextCli(
      ["install", "--plan", "plan.json"],
      {
        runInstallCommand: async (argv) => {
          installCalls.push(argv);
          return {
            output: "install",
            result: {} as never,
          };
        },
      },
    );
    const syncExitCode = await runOmniContextCli(
      ["sync", "--target", "codex-cli"],
      {
        runSyncCommand: async (argv) => {
          syncCalls.push(argv);
          return {
            output: "sync",
            result: {} as never,
          };
        },
      },
    );

    expect(installExitCode).toBe(0);
    expect(syncExitCode).toBe(0);
    expect(installCalls).toEqual([["--plan", "plan.json"]]);
    expect(syncCalls).toEqual([["--target", "codex-cli"]]);
  });

  it("routes update rollback repair uninstall and doctor lifecycle commands", async () => {
    const updateCalls: string[][] = [];
    const rollbackCalls: string[][] = [];
    const repairCalls: string[][] = [];
    const uninstallCalls: string[][] = [];
    const doctorCalls: string[][] = [];

    await runOmniContextCli(["update", "--apply"], {
      runUpdateCommand: async (argv) => {
        updateCalls.push(argv);
        return {
          output: "update",
          result: {} as never,
        };
      },
    });
    await runOmniContextCli(["rollback", "--apply"], {
      runRollbackCommand: async (argv) => {
        rollbackCalls.push(argv);
        return {
          output: "rollback",
          result: {} as never,
        };
      },
    });
    await runOmniContextCli(["repair"], {
      runRepairCommand: async (argv) => {
        repairCalls.push(argv);
        return {
          output: "repair",
          result: {} as never,
        };
      },
    });
    await runOmniContextCli(["uninstall", "--target", "cursor"], {
      runUninstallCommand: async (argv) => {
        uninstallCalls.push(argv);
        return {
          output: "uninstall",
          result: {} as never,
        };
      },
    });
    await runOmniContextCli(["doctor", "--json"], {
      runDoctorCommand: async (argv) => {
        doctorCalls.push(argv);
        return {
          output: "doctor",
          report: {} as never,
        };
      },
    });

    expect(updateCalls).toEqual([["--apply"]]);
    expect(rollbackCalls).toEqual([["--apply"]]);
    expect(repairCalls).toEqual([[]]);
    expect(uninstallCalls).toEqual([["--target", "cursor"]]);
    expect(doctorCalls).toEqual([["--json"]]);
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
    expect(writes[0]).toContain("generate targets");
    expect(writes[0]).toContain("report support");
    expect(writes[0]).toContain("install");
    expect(writes[0]).toContain("list installed");
    expect(writes[0]).toContain("sync");
    expect(writes[0]).toContain("update");
    expect(writes[0]).toContain("rollback");
    expect(writes[0]).toContain("repair");
    expect(writes[0]).toContain("uninstall");
    expect(writes[0]).toContain("doctor");
    expect(writes[1]).toContain("import local");
    expect(writes[1]).toContain("import github");
    expect(writes[1]).toContain("resolve conflicts");
    expect(writes[1]).toContain("generate targets");
    expect(writes[1]).toContain("report support");
    expect(writes[1]).toContain("install");
    expect(writes[1]).toContain("list installed");
    expect(writes[1]).toContain("sync");
    expect(writes[1]).toContain("update");
    expect(writes[1]).toContain("rollback");
    expect(writes[1]).toContain("repair");
    expect(writes[1]).toContain("uninstall");
    expect(writes[1]).toContain("doctor");
  });

  it("runs node ./bin/omni-context.js import local against the real fixture", async () => {
    const result = await runCliProcess([
      "import",
      "local",
      "--path",
      localImportFixtureRoot,
    ]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Source");
    expect(result.stdout).toContain("Recognition");
    expect(result.stdout).toContain("Schema");
    expect(result.stdout).toContain("Conflicts");
    expect(result.stderr).toBe("");
  });

  it("returns a nonzero exit code and usage text for an incomplete subprocess command", async () => {
    const result = await runCliProcess(["import"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("Usage:");
    expect(result.stdout).toContain("import local");
    expect(result.stdout).toContain("import github");
    expect(result.stdout).toContain("resolve conflicts");
    expect(result.stdout).toContain("generate targets");
    expect(result.stdout).toContain("report support");
    expect(result.stdout).toContain("install");
    expect(result.stdout).toContain("doctor");
  });
});
