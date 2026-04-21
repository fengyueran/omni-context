import { parseArgs } from "node:util";

import { rollbackLifecycleTransaction as defaultRollbackLifecycleTransaction } from "../application/use-cases/rollback-lifecycle-transaction.js";
import { formatLifecycleTransaction } from "../cli/format-installed-status.js";
import type { ScopeName } from "../domain/contracts/index.js";
import {
  type LifecycleTargetOption,
  createManagedStateStoreForScope,
  resolveLifecyclePaths,
  resolveTargetFilter,
} from "./lifecycle-support.js";

export interface RunRollbackCommandDependencies {
  rollbackLifecycleTransaction?: typeof defaultRollbackLifecycleTransaction;
  createManagedStateStoreForScope?: typeof createManagedStateStoreForScope;
  writeStdout?: (output: string) => void;
  cwd?: string;
  homeDirectory?: string;
}

export async function runRollbackCommand(
  argv: string[],
  dependencies: RunRollbackCommandDependencies = {},
) {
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
    const rollbackLifecycleTransaction =
      dependencies.rollbackLifecycleTransaction ??
      defaultRollbackLifecycleTransaction;
    const result = await rollbackLifecycleTransaction(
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
