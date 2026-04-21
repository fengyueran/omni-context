import { parseArgs } from "node:util";

import { runLifecycleDoctor as defaultRunLifecycleDoctor } from "../application/use-cases/run-lifecycle-doctor.js";
import { formatDoctorReport } from "../cli/format-doctor-report.js";
import type { ScopeName } from "../domain/contracts/index.js";
import {
  type LifecycleTargetOption,
  createManagedStateStoreForScope,
  resolveLifecyclePaths,
  resolveTargetFilter,
} from "./lifecycle-support.js";

export interface RunDoctorCommandDependencies {
  runLifecycleDoctor?: typeof defaultRunLifecycleDoctor;
  createManagedStateStoreForScope?: typeof createManagedStateStoreForScope;
  writeStdout?: (output: string) => void;
  cwd?: string;
  homeDirectory?: string;
}

export async function runDoctorCommand(
  argv: string[],
  dependencies: RunDoctorCommandDependencies = {},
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
      json: {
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
    const runLifecycleDoctor =
      dependencies.runLifecycleDoctor ?? defaultRunLifecycleDoctor;
    const report = await runLifecycleDoctor(
      {
        scope,
        targetFilter: resolveTargetFilter(
          parsed.values.target as LifecycleTargetOption,
        ),
      },
      {
        stateStore: store,
        scopeRootDirectory: lifecyclePaths.scopeRootDirectory,
      },
    );
    const output = parsed.values.json
      ? JSON.stringify(report, null, 2)
      : formatDoctorReport(report);

    dependencies.writeStdout?.(`${output}\n`);

    return {
      output,
      report,
    };
  } finally {
    store.close();
  }
}
