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
  createEmptyManagedInstallationState,
  deriveManagedLifecycleSession,
  filterPlanningReportByTargets,
} from "./lifecycle-shared.js";

export interface UninstallManagedInstallationInput {
  scope: ScopeName;
  targetFilter?: TargetId[];
  apply: boolean;
}

export interface UninstallManagedInstallationDependencies {
  stateStore: ManagedStateStore;
  scopeRootDirectory: string;
  backupDirectory: string;
  now?: () => Date;
  createTransactionId?: () => string;
}

function defaultTransactionId(): string {
  return `txn-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function createRemainingState(input: {
  currentState: Awaited<
    ReturnType<ManagedStateStore["loadManagedInstallationState"]>
  >;
  scope: ScopeName;
  targetFilter?: TargetId[];
  updatedAt: string;
}) {
  if (!input.currentState) {
    return createEmptyManagedInstallationState({
      scope: input.scope,
      updatedAt: input.updatedAt,
    });
  }

  const shouldKeepTarget = (target: TargetId): boolean =>
    input.targetFilter ? !input.targetFilter.includes(target) : false;
  const managedArtifacts = input.currentState.managedArtifacts.filter(
    (artifact) =>
      shouldKeepTarget(artifact.target) ||
      artifact.ownershipMode === "user-owned-overlay",
  );
  const installations = input.currentState.installations
    .map((installation) => ({
      ...installation,
      targets: installation.targets.filter(shouldKeepTarget),
      installedArtifacts: installation.installedArtifacts.filter((artifactId) =>
        managedArtifacts.some((artifact) => artifact.artifactId === artifactId),
      ),
    }))
    .filter((installation) => installation.targets.length > 0);

  if (installations.length === 0 && managedArtifacts.length === 0) {
    return createEmptyManagedInstallationState({
      scope: input.scope,
      updatedAt: input.updatedAt,
    });
  }

  return {
    ...input.currentState,
    updatedAt: input.updatedAt,
    installations,
    managedArtifacts,
    lastSuccessfulTransaction: null,
  };
}

/**
 * Uninstall generated or authoritative managed outputs while preserving overlays.
 */
export async function uninstallManagedInstallation(
  input: UninstallManagedInstallationInput,
  dependencies: UninstallManagedInstallationDependencies,
): Promise<{
  transaction: LifecycleTransaction;
  applied: boolean;
}> {
  const now = dependencies.now ?? (() => new Date());
  const currentState =
    await dependencies.stateStore.loadManagedInstallationState({
      scope: input.scope,
    });
  const currentSession = await dependencies.stateStore.loadLifecycleSession({
    scope: input.scope,
  });

  if (!currentState) {
    throw new Error(
      `No managed installation state found for scope: ${input.scope}`,
    );
  }

  const emptyReport: TargetPlanningReport = filterPlanningReportByTargets(
    {
      schemaVersion: 1,
      generatedAt: now().toISOString(),
      manifestDigest: currentState.manifestDigest,
      targets: currentState.lastSuccessfulTransaction?.targets ?? [],
      plans: [],
      supportExplanations: [],
    },
    input.targetFilter,
  );
  const transaction = buildTransactionPreview({
    report: emptyReport,
    transactionId:
      dependencies.createTransactionId?.() ?? defaultTransactionId(),
    createdAt: now().toISOString(),
    scope: input.scope,
    state: {
      ...currentState,
      managedArtifacts: currentState.managedArtifacts.filter((artifact) =>
        input.targetFilter
          ? input.targetFilter.includes(artifact.target)
          : true,
      ),
    },
  });

  if (!input.apply) {
    await dependencies.stateStore.saveLifecycleTransaction(transaction);

    return {
      transaction,
      applied: false,
    };
  }

  const appliedTransaction = await applyPlanningReportTransaction({
    report: emptyReport,
    transaction: {
      ...transaction,
      status: "applied",
    },
    scopeRootDirectory: dependencies.scopeRootDirectory,
    backupDirectory: dependencies.backupDirectory,
  });
  const nextState = createRemainingState({
    currentState,
    scope: input.scope,
    targetFilter: input.targetFilter,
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
      report: currentSession?.planningReport ?? emptyReport,
      storedAt: now().toISOString(),
      previousPlanningReport: currentSession?.planningReport ?? null,
      previousState: currentState,
      currentState: nextState,
      currentTransactionId: appliedTransaction.transactionId,
    }),
  );

  return {
    transaction: appliedTransaction,
    applied: true,
  };
}
