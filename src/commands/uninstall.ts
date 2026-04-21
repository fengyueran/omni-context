import { parseArgs } from "node:util";

import { uninstallManagedInstallation as defaultUninstallManagedInstallation } from "../application/use-cases/uninstall-managed-installation.js";
import { formatLifecycleTransaction } from "../cli/format-installed-status.js";
import type { ScopeName } from "../domain/contracts/index.js";
import {
  type LifecycleTargetOption,
  createManagedStateStoreForScope,
  resolveLifecyclePaths,
  resolveTargetFilter,
} from "./lifecycle-support.js";

export interface RunUninstallCommandDependencies {
  uninstallManagedInstallation?: typeof defaultUninstallManagedInstallation;
  createManagedStateStoreForScope?: typeof createManagedStateStoreForScope;
  writeStdout?: (output: string) => void;
  cwd?: string;
  homeDirectory?: string;
}

export async function runUninstallCommand(
  argv: string[],
  dependencies: RunUninstallCommandDependencies = {},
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
    const uninstallManagedInstallation =
      dependencies.uninstallManagedInstallation ??
      defaultUninstallManagedInstallation;
    const result = await uninstallManagedInstallation(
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
