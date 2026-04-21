import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import type {
  ScopeName,
  TargetId,
  TargetPlanningReport,
} from "../domain/contracts/index.js";
import { validateTargetArtifactPlan } from "../domain/contracts/index.js";
import type { ManagedStateStore } from "../state-store/managed-state-store.js";

export type LifecycleScopeOption = ScopeName | "all";
export type LifecycleTargetOption = Exclude<TargetId, "claude-code"> | "all";

export async function readPlanningReportFile(
  filePath: string,
): Promise<TargetPlanningReport> {
  const fileContents = await readFile(filePath, "utf8");
  const parsed = JSON.parse(fileContents) as unknown;
  const validation = validateTargetArtifactPlan(parsed);

  if (!validation.valid) {
    throw new Error(
      `Invalid target planning report: ${validation.errors.join("; ")}`,
    );
  }

  return parsed as TargetPlanningReport;
}

export function resolveScopeList(scope: LifecycleScopeOption): ScopeName[] {
  if (scope === "all") {
    return ["global", "project"];
  }

  return [scope];
}

export function resolveTargetFilter(
  target: LifecycleTargetOption | undefined,
): Array<"codex-cli" | "cursor"> | undefined {
  if (!target || target === "all") {
    return undefined;
  }

  return [target];
}

export function resolveLifecyclePaths(input: {
  scope: ScopeName;
  cwd?: string;
  homeDirectory?: string;
}): {
  scopeRootDirectory: string;
  databasePath: string;
  backupDirectory: string;
} {
  const cwd = input.cwd ?? process.cwd();
  const homeDirectory = input.homeDirectory ?? homedir();
  const scopeRootDirectory = input.scope === "project" ? cwd : homeDirectory;
  const stateDirectory =
    input.scope === "project"
      ? join(scopeRootDirectory, ".omni-context")
      : join(scopeRootDirectory, ".omni-context");

  return {
    scopeRootDirectory,
    databasePath: join(stateDirectory, "lifecycle.sqlite"),
    backupDirectory: join(stateDirectory, "backups"),
  };
}

export async function createManagedStateStoreForScope(input: {
  scope: ScopeName;
  cwd?: string;
  homeDirectory?: string;
}): Promise<
  ManagedStateStore & {
    close(): void;
  }
> {
  const paths = resolveLifecyclePaths(input);
  const { SqliteManagedStateStore } = await import(
    "../state-store/sqlite-managed-state-store.js"
  );

  return await SqliteManagedStateStore.create(paths.databasePath);
}
