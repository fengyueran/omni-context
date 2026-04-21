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

export interface UpdateInstalledTargetsInput {
  scope: ScopeName;
  targetFilter?: TargetId[];
  apply: boolean;
}

export interface UpdateInstalledTargetsDependencies {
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

/**
 * Refresh managed sources, regenerate desired planning, then preview/apply updates.
 */
export async function updateInstalledTargets(
  input: UpdateInstalledTargetsInput,
  dependencies: UpdateInstalledTargetsDependencies,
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
      refreshSources: true,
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
  const updateTransaction = markTransactionDrifted(preview, report, [
    ...driftDiagnostics,
    {
      severity: "info",
      code: "updated-source-planning",
      message:
        "Update refreshed source snapshots and regenerated the desired planning report.",
    },
  ]);

  if (!input.apply) {
    await dependencies.stateStore.saveLifecycleTransaction(updateTransaction);

    return {
      transaction: updateTransaction,
      applied: false,
    };
  }

  const appliedTransaction = await applyPlanningReportTransaction({
    report,
    transaction: updateTransaction,
    scopeRootDirectory: dependencies.scopeRootDirectory,
    backupDirectory: dependencies.backupDirectory,
  });
  const nextState = deriveManagedInstallationState({
    report,
    scope: input.scope,
    transactionId: appliedTransaction.transactionId,
    updatedAt: now().toISOString(),
  });

  await dependencies.stateStore.saveLifecycleTransaction(appliedTransaction);
  await dependencies.stateStore.saveManagedInstallationState(
    { scope: input.scope },
    nextState,
  );
  await dependencies.stateStore.saveLifecycleSession(
    deriveManagedLifecycleSession({
      scope: input.scope,
      report,
      storedAt: now().toISOString(),
      previousPlanningReport: previousSession?.planningReport ?? null,
      previousState,
      currentState: nextState,
      currentTransactionId: appliedTransaction.transactionId,
    }),
  );

  return {
    transaction: appliedTransaction,
    applied: true,
  };
}
