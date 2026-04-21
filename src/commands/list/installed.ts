import { parseArgs } from "node:util";

import { listInstalledModules as defaultListInstalledModules } from "../../application/use-cases/list-installed-modules.js";
import { formatInstalledModules } from "../../cli/format-installed-status.js";
import type { ScopeName } from "../../domain/contracts/index.js";
import {
  type LifecycleScopeOption,
  type LifecycleTargetOption,
  createManagedStateStoreForScope,
  resolveScopeList,
} from "../lifecycle-support.js";

export interface RunListInstalledCommandDependencies {
  listInstalledModules?: typeof defaultListInstalledModules;
  createManagedStateStoreForScope?: typeof createManagedStateStoreForScope;
  writeStdout?: (output: string) => void;
  cwd?: string;
  homeDirectory?: string;
}

export interface RunListInstalledCommandResult {
  output: string;
  rows: Awaited<ReturnType<typeof defaultListInstalledModules>>;
}

/**
 * Print the installed module status view from persisted managed lifecycle state.
 */
export async function runListInstalledCommand(
  argv: string[],
  dependencies: RunListInstalledCommandDependencies = {},
): Promise<RunListInstalledCommandResult> {
  const parsed = parseArgs({
    args: argv,
    options: {
      scope: {
        type: "string",
        default: "all",
      },
      target: {
        type: "string",
        default: "all",
      },
      json: {
        type: "boolean",
        default: false,
      },
    },
    strict: true,
    allowPositionals: false,
  });
  const scope = parsed.values.scope as LifecycleScopeOption;
  const target =
    parsed.values.target === "all"
      ? undefined
      : (parsed.values.target as LifecycleTargetOption);
  const scopes = resolveScopeList(scope);
  const createStore =
    dependencies.createManagedStateStoreForScope ??
    createManagedStateStoreForScope;
  const stores = Object.fromEntries(
    await Promise.all(
      scopes.map(async (currentScope) => [
        currentScope,
        await createStore({
          scope: currentScope,
          cwd: dependencies.cwd,
          homeDirectory: dependencies.homeDirectory,
        }),
      ]),
    ),
  ) as Record<
    ScopeName,
    Awaited<ReturnType<typeof createManagedStateStoreForScope>>
  >;

  try {
    const listInstalledModules =
      dependencies.listInstalledModules ?? defaultListInstalledModules;
    const rows = await listInstalledModules(
      {
        scopes,
        target: target === undefined || target === "all" ? undefined : target,
      },
      {
        stores,
      },
    );
    const output = parsed.values.json
      ? JSON.stringify(rows, null, 2)
      : formatInstalledModules(rows);

    dependencies.writeStdout?.(`${output}\n`);

    return {
      output,
      rows,
    };
  } finally {
    for (const store of Object.values(stores)) {
      store.close();
    }
  }
}
