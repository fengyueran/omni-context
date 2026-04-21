import { parseArgs } from "node:util";

import { updateInstalledTargets as defaultUpdateInstalledTargets } from "../application/use-cases/update-installed-targets.js";
import { formatLifecycleTransaction } from "../cli/format-installed-status.js";
import type { ScopeName } from "../domain/contracts/index.js";
import {
  type LifecycleTargetOption,
  createManagedStateStoreForScope,
  resolveLifecyclePaths,
  resolveTargetFilter,
} from "./lifecycle-support.js";

export interface RunUpdateCommandDependencies {
  updateInstalledTargets?: typeof defaultUpdateInstalledTargets;
  createManagedStateStoreForScope?: typeof createManagedStateStoreForScope;
  writeStdout?: (output: string) => void;
  cwd?: string;
  homeDirectory?: string;
}

export interface RunUpdateCommandResult {
  output: string;
  result: Awaited<ReturnType<typeof defaultUpdateInstalledTargets>>;
}

export async function runUpdateCommand(
  argv: string[],
  dependencies: RunUpdateCommandDependencies = {},
): Promise<RunUpdateCommandResult> {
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
    const updateInstalledTargets =
      dependencies.updateInstalledTargets ?? defaultUpdateInstalledTargets;
    const result = await updateInstalledTargets(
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
