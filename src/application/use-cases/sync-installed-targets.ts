import type {
  LifecycleTransaction,
  ScopeName,
  TargetId,
} from "../../domain/contracts/index.js";
import type { ManagedStateStore } from "../../state-store/managed-state-store.js";
import { buildTransactionPreview } from "./build-transaction-preview.js";
import {
  applyPlanningReportTransaction,
  deriveManagedInstallationState,
  deriveManagedLifecycleSession,
  detectPlanningReportDrift,
  markTransactionDrifted,
} from "./lifecycle-shared.js";
import { rebuildPlanFromManagedState as defaultRebuildPlanFromManagedState } from "./rebuild-plan-from-managed-state.js";

export interface SyncInstalledTargetsInput {
  scope: ScopeName;
  targetFilter?: TargetId[];
  apply: boolean;
}

export interface SyncInstalledTargetsDependencies {
  stateStore: ManagedStateStore;
  scopeRootDirectory: string;
  backupDirectory: string;
  rebuildPlanFromManagedState?: typeof defaultRebuildPlanFromManagedState;
  now?: () => Date;
  createTransactionId?: () => string;
}

function defaultTransactionId(): string {
  return `txn-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

async function persistResult(input: {
  report: Awaited<ReturnType<typeof defaultRebuildPlanFromManagedState>>;
  scope: ScopeName;
  transaction: LifecycleTransaction;
  stateStore: ManagedStateStore;
  previousState: Awaited<
    ReturnType<ManagedStateStore["loadManagedInstallationState"]>
  >;
  previousPlanningReport: Awaited<
    ReturnType<typeof defaultRebuildPlanFromManagedState>
  > | null;
  now: Date;
}): Promise<void> {
  const nextState = deriveManagedInstallationState({
    report: input.report,
    scope: input.scope,
    transactionId: input.transaction.transactionId,
    updatedAt: input.now.toISOString(),
  });

  await input.stateStore.saveLifecycleTransaction(input.transaction);
  await input.stateStore.saveManagedInstallationState(
    { scope: input.scope },
    nextState,
  );
  await input.stateStore.saveLifecycleSession(
    deriveManagedLifecycleSession({
      scope: input.scope,
      report: input.report,
      storedAt: input.now.toISOString(),
      previousPlanningReport: input.previousPlanningReport,
      previousState: input.previousState,
      currentState: nextState,
      currentTransactionId: input.transaction.transactionId,
    }),
  );
}

/**
 * Re-sync the current environment against the managed desired planning report.
 */
export async function syncInstalledTargets(
  input: SyncInstalledTargetsInput,
  dependencies: SyncInstalledTargetsDependencies,
): Promise<{
  transaction: LifecycleTransaction;
  applied: boolean;
}> {
  const now = dependencies.now ?? (() => new Date());
  const rebuildPlanFromManagedState =
    dependencies.rebuildPlanFromManagedState ??
    defaultRebuildPlanFromManagedState;
  const previousState =
    await dependencies.stateStore.loadManagedInstallationState({
      scope: input.scope,
    });
  const previousSession = await dependencies.stateStore.loadLifecycleSession({
    scope: input.scope,
  });

  if (!previousState) {
    throw new Error(
      `No managed installation state found for scope: ${input.scope}`,
    );
  }

  const report = await rebuildPlanFromManagedState(
    {
      scope: input.scope,
      targetFilter: input.targetFilter,
      refreshSources: false,
    },
    {
      stateStore: dependencies.stateStore,
      now,
    },
  );
  const preview = buildTransactionPreview({
    report,
    transactionId:
      dependencies.createTransactionId?.() ?? defaultTransactionId(),
    createdAt: now().toISOString(),
    scope: input.scope,
    state: previousState,
  });
  const driftDiagnostics = await detectPlanningReportDrift(
    report,
    dependencies.scopeRootDirectory,
  );
  const transaction = markTransactionDrifted(preview, report, driftDiagnostics);

  if (!input.apply) {
    await dependencies.stateStore.saveLifecycleTransaction(transaction);

    return {
      transaction,
      applied: false,
    };
  }

  const appliedTransaction = await applyPlanningReportTransaction({
    report,
    transaction,
    scopeRootDirectory: dependencies.scopeRootDirectory,
    backupDirectory: dependencies.backupDirectory,
  });

  await persistResult({
    report,
    scope: input.scope,
    transaction: appliedTransaction,
    stateStore: dependencies.stateStore,
    previousState,
    previousPlanningReport: previousSession?.planningReport ?? null,
    now: now(),
  });

  return {
    transaction: appliedTransaction,
    applied: true,
  };
}
