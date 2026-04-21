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
    expect(writes[1]).toContain("import local");
    expect(writes[1]).toContain("import github");
    expect(writes[1]).toContain("resolve conflicts");
    expect(writes[1]).toContain("generate targets");
    expect(writes[1]).toContain("report support");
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
  });
});
