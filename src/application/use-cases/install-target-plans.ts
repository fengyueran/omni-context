import type {
  LifecycleTransaction,
  ScopeName,
  TargetId,
  TargetPlanningReport,
} from "../../domain/contracts/index.js";
import type { ManagedStateStore } from "../../state-store/managed-state-store.js";
import { buildTransactionPreview } from "./build-transaction-preview.js";
import {
  applyPlanningReportTransaction,
  deriveManagedInstallationState,
  deriveManagedLifecycleSession,
  filterPlanningReportByTargets,
} from "./lifecycle-shared.js";

export interface InstallTargetPlansInput {
  report: TargetPlanningReport;
  scope: ScopeName;
  targetFilter?: TargetId[];
  apply: boolean;
}

export interface InstallTargetPlansDependencies {
  stateStore: ManagedStateStore;
  scopeRootDirectory: string;
  backupDirectory: string;
  now?: () => Date;
  createTransactionId?: () => string;
}

export interface InstallTargetPlansResult {
  transaction: LifecycleTransaction;
  state: Awaited<ReturnType<ManagedStateStore["loadManagedInstallationState"]>>;
  touchedPaths: string[];
  createdBackups: string[];
  applied: boolean;
}

function defaultTransactionId(): string {
  return `txn-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

/**
 * Install a target planning report through the shared preview -> apply pipeline.
 */
export async function installTargetPlans(
  input: InstallTargetPlansInput,
  dependencies: InstallTargetPlansDependencies,
): Promise<InstallTargetPlansResult> {
  const now = dependencies.now ?? (() => new Date());
  const transactionId =
    dependencies.createTransactionId?.() ?? defaultTransactionId();
  const report = filterPlanningReportByTargets(
    input.report,
    input.targetFilter,
  );
  const previousState =
    await dependencies.stateStore.loadManagedInstallationState({
      scope: input.scope,
    });
  const previousSession = await dependencies.stateStore.loadLifecycleSession({
    scope: input.scope,
  });
  const previewTransaction = buildTransactionPreview({
    report,
    transactionId,
    createdAt: now().toISOString(),
    scope: input.scope,
    state: previousState,
  });

  if (!input.apply) {
    await dependencies.stateStore.saveLifecycleTransaction(previewTransaction);

    return {
      transaction: previewTransaction,
      state: previousState,
      touchedPaths: previewTransaction.touchedPaths,
      createdBackups: [],
      applied: false,
    };
  }

  const appliedTransaction = await applyPlanningReportTransaction({
    report,
    transaction: previewTransaction,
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
    state: nextState,
    touchedPaths: appliedTransaction.touchedPaths,
    createdBackups: appliedTransaction.backupPointers.map(
      (pointer) => pointer.snapshotPath,
    ),
    applied: true,
  };
}
