#!/usr/bin/env node

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import ts from "typescript";

function createDiagnosticMessage(diagnostic) {
  return ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
}

async function loadRunOmniContextCli() {
  const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const tempDir = await mkdtemp(join(tmpdir(), "omni-context-cli-"));
  const configPath = resolve(projectRoot, "tsconfig.json");
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);

  if (configFile.error) {
    throw new Error(createDiagnosticMessage(configFile.error));
  }

  const parsedConfig = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    projectRoot,
    {
      noEmit: false,
      outDir: tempDir,
      declaration: false,
      emitDeclarationOnly: false,
      sourceMap: false,
    },
    configPath,
  );
  const sourceFiles = parsedConfig.fileNames.filter((filePath) =>
    filePath.includes(`${resolve(projectRoot, "src")}/`),
  );
  const program = ts.createProgram(sourceFiles, parsedConfig.options);
  const emitResult = program.emit();
  const diagnostics = ts
    .getPreEmitDiagnostics(program)
    .concat(emitResult.diagnostics)
    .filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error);

  if (diagnostics.length > 0) {
    throw new Error(
      diagnostics.map((diagnostic) => createDiagnosticMessage(diagnostic)).join("\n"),
    );
  }

  process.on("exit", () => {
    void rm(tempDir, { recursive: true, force: true });
  });

  const runtimeModule = await import(
    pathToFileURL(join(tempDir, "src/cli/run-omni-context.js")).href
  );

  return runtimeModule.runOmniContextCli;
}

const runOmniContextCli = await loadRunOmniContextCli();
const exitCode = await runOmniContextCli(process.argv.slice(2), {
  writeStdout: (output) => {
    process.stdout.write(output);
  },
  writeStderr: (output) => {
    process.stderr.write(output);
  },
});

process.exitCode = exitCode;
