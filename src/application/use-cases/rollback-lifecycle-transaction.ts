import { copyFile, mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import type {
  LifecycleTransaction,
  ScopeName,
  TargetId,
} from "../../domain/contracts/index.js";
import type { ManagedStateStore } from "../../state-store/managed-state-store.js";
import {
  createEmptyManagedInstallationState,
  deriveManagedLifecycleSession,
} from "./lifecycle-shared.js";

export interface RollbackLifecycleTransactionInput {
  scope: ScopeName;
  targetFilter?: TargetId[];
  apply: boolean;
}

export interface RollbackLifecycleTransactionDependencies {
  stateStore: ManagedStateStore;
  scopeRootDirectory: string;
  now?: () => Date;
  createTransactionId?: () => string;
}

function defaultTransactionId(): string {
  return `txn-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function filterTransactionRows(
  transaction: LifecycleTransaction,
  targetFilter?: TargetId[],
) {
  if (!targetFilter || targetFilter.length === 0) {
    return transaction.rows;
  }

  return transaction.rows.filter((row) => targetFilter.includes(row.target));
}

/**
 * Roll back the last successful lifecycle transaction using stored backups.
 */
export async function rollbackLifecycleTransaction(
  input: RollbackLifecycleTransactionInput,
  dependencies: RollbackLifecycleTransactionDependencies,
): Promise<{
  transaction: LifecycleTransaction;
  applied: boolean;
}> {
  const now = dependencies.now ?? (() => new Date());
  const previousSession = await dependencies.stateStore.loadLifecycleSession({
    scope: input.scope,
  });
  const lastTransaction =
    await dependencies.stateStore.loadLastSuccessfulTransaction({
      scope: input.scope,
    });

  if (!lastTransaction) {
    throw new Error(
      `No last successful transaction found for scope: ${input.scope}`,
    );
  }

  const rows = filterTransactionRows(lastTransaction, input.targetFilter).map(
    (row) => ({
      ...row,
      action: lastTransaction.backupPointers.some(
        (pointer) =>
          resolve(pointer.path) ===
          resolve(dependencies.scopeRootDirectory, row.outputPath),
      )
        ? ("update" as const)
        : ("delete" as const),
    }),
  );
  const transaction: LifecycleTransaction = {
    ...lastTransaction,
    transactionId:
      dependencies.createTransactionId?.() ?? defaultTransactionId(),
    createdAt: now().toISOString(),
    rows,
    touchedPaths: [...new Set(rows.map((row) => row.outputPath))],
    status: input.apply ? "rolled-back" : "preview",
    diagnostics: [
      {
        severity: "info",
        code: "last-successful-transaction-loaded",
        message:
          "Rollback is anchored to the last successful lifecycle transaction.",
      },
    ],
  };

  if (!input.apply) {
    await dependencies.stateStore.saveLifecycleTransaction(transaction);

    return {
      transaction,
      applied: false,
    };
  }

  const restoredPaths = new Set(
    lastTransaction.backupPointers.map((pointer) => resolve(pointer.path)),
  );

  for (const pointer of lastTransaction.backupPointers) {
    const destinationPath = resolve(pointer.path);

    await mkdir(dirname(destinationPath), { recursive: true });
    await copyFile(pointer.snapshotPath, destinationPath);
  }

  for (const relativePath of transaction.touchedPaths) {
    const absolutePath = resolve(dependencies.scopeRootDirectory, relativePath);

    if (!restoredPaths.has(absolutePath)) {
      await rm(absolutePath, { force: true });
    }
  }

  const nextState =
    previousSession?.previousState ??
    createEmptyManagedInstallationState({
      scope: input.scope,
      updatedAt: now().toISOString(),
    });

  await dependencies.stateStore.saveLifecycleTransaction(transaction);
  await dependencies.stateStore.saveManagedInstallationState(
    { scope: input.scope },
    nextState,
  );
  await dependencies.stateStore.saveLifecycleSession(
    deriveManagedLifecycleSession({
      scope: input.scope,
      report: previousSession?.previousPlanningReport ??
        previousSession?.planningReport ?? {
          schemaVersion: 1,
          generatedAt: now().toISOString(),
          manifestDigest: nextState.manifestDigest,
          targets: nextState.lastSuccessfulTransaction?.targets ?? [],
          plans: [],
          supportExplanations: [],
        },
      storedAt: now().toISOString(),
      previousPlanningReport: null,
      previousState: null,
      currentState: nextState,
      currentTransactionId: transaction.transactionId,
    }),
  );

  return {
    transaction,
    applied: true,
  };
}
