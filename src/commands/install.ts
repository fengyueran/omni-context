import { parseArgs } from "node:util";

import { installTargetPlans as defaultInstallTargetPlans } from "../application/use-cases/install-target-plans.js";
import { formatLifecycleTransaction } from "../cli/format-installed-status.js";
import type {
  ScopeName,
  TargetPlanningReport,
} from "../domain/contracts/index.js";
import {
  type LifecycleTargetOption,
  createManagedStateStoreForScope,
  readPlanningReportFile as defaultReadPlanningReportFile,
  resolveLifecyclePaths,
  resolveTargetFilter,
} from "./lifecycle-support.js";

export interface RunInstallCommandDependencies {
  readPlanningReportFile?: (filePath: string) => Promise<TargetPlanningReport>;
  installTargetPlans?: typeof defaultInstallTargetPlans;
  createManagedStateStoreForScope?: typeof createManagedStateStoreForScope;
  writeStdout?: (output: string) => void;
  cwd?: string;
  homeDirectory?: string;
}

export interface RunInstallCommandResult {
  output: string;
  result: Awaited<ReturnType<typeof defaultInstallTargetPlans>>;
}

/**
 * Parse lifecycle install flags and route the work into the application layer.
 */
export async function runInstallCommand(
  argv: string[],
  dependencies: RunInstallCommandDependencies = {},
): Promise<RunInstallCommandResult> {
  const parsed = parseArgs({
    args: argv,
    options: {
      plan: {
        type: "string",
      },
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
  const planPath = parsed.values.plan;

  if (!planPath) {
    throw new Error("Missing required flag: --plan");
  }

  const scope = parsed.values.scope as ScopeName;
  const target = parsed.values.target as LifecycleTargetOption;
  const readPlanningReportFile =
    dependencies.readPlanningReportFile ?? defaultReadPlanningReportFile;
  const planningReport = await readPlanningReportFile(planPath);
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
    const installTargetPlans =
      dependencies.installTargetPlans ?? defaultInstallTargetPlans;
    const result = await installTargetPlans(
      {
        report: planningReport,
        scope,
        targetFilter: resolveTargetFilter(target),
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
