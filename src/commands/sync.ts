import { parseArgs } from "node:util";

import { syncInstalledTargets as defaultSyncInstalledTargets } from "../application/use-cases/sync-installed-targets.js";
import { formatLifecycleTransaction } from "../cli/format-installed-status.js";
import type { ScopeName } from "../domain/contracts/index.js";
import {
  type LifecycleTargetOption,
  createManagedStateStoreForScope,
  resolveLifecyclePaths,
  resolveTargetFilter,
} from "./lifecycle-support.js";

export interface RunSyncCommandDependencies {
  syncInstalledTargets?: typeof defaultSyncInstalledTargets;
  createManagedStateStoreForScope?: typeof createManagedStateStoreForScope;
  writeStdout?: (output: string) => void;
  cwd?: string;
  homeDirectory?: string;
}

export interface RunSyncCommandResult {
  output: string;
  result: Awaited<ReturnType<typeof defaultSyncInstalledTargets>>;
}

export async function runSyncCommand(
  argv: string[],
  dependencies: RunSyncCommandDependencies = {},
): Promise<RunSyncCommandResult> {
  const parsed = parseArgs({
    args: argv,
    options: {
      scope: {
        type: "string",
        default: "project",
      },
      target: {
        type: "string",
        default: "all",
      },
      apply: {
        type: "boolean",
        default: false,
      },
    },
    strict: true,
    allowPositionals: false,
  });
  const scope = parsed.values.scope as ScopeName;
  const createStore =
    dependencies.createManagedStateStoreForScope ??
    createManagedStateStoreForScope;
  const store = await createStore({
    scope,
    cwd: dependencies.cwd,
    homeDirectory: dependencies.homeDirectory,
  });
  const lifecyclePaths = resolveLifecyclePaths({
    scope,
    cwd: dependencies.cwd,
    homeDirectory: dependencies.homeDirectory,
  });

  try {
    const syncInstalledTargets =
      dependencies.syncInstalledTargets ?? defaultSyncInstalledTargets;
    const result = await syncInstalledTargets(
      {
        scope,
        targetFilter: resolveTargetFilter(
          parsed.values.target as LifecycleTargetOption,
        ),
        apply: parsed.values.apply,
      },
      {
        stateStore: store,
        scopeRootDirectory: lifecyclePaths.scopeRootDirectory,
        backupDirectory: lifecyclePaths.backupDirectory,
      },
    );
    const output = formatLifecycleTransaction(result.transaction);

    dependencies.writeStdout?.(`${output}\n`);

    return {
      output,
      result,
    };
  } finally {
    store.close();
  }
}
