import type { ScopeName, TargetId } from "../../domain/contracts/index.js";
import type { ManagedStateStore } from "../../state-store/managed-state-store.js";
import { syncInstalledTargets as defaultSyncInstalledTargets } from "./sync-installed-targets.js";

export interface RepairManagedInstallationInput {
  scope: ScopeName;
  targetFilter?: TargetId[];
  apply: boolean;
}

export interface RepairManagedInstallationDependencies {
  stateStore: ManagedStateStore;
  scopeRootDirectory: string;
  backupDirectory: string;
  syncInstalledTargets?: typeof defaultSyncInstalledTargets;
  now?: () => Date;
  createTransactionId?: () => string;
}

/**
 * Repair managed drift while preserving user-owned overlays.
 */
export async function repairManagedInstallation(
  input: RepairManagedInstallationInput,
  dependencies: RepairManagedInstallationDependencies,
): Promise<Awaited<ReturnType<typeof defaultSyncInstalledTargets>>> {
  const syncInstalledTargets =
    dependencies.syncInstalledTargets ?? defaultSyncInstalledTargets;

  return await syncInstalledTargets(
    {
      scope: input.scope,
      targetFilter: input.targetFilter,
      apply: input.apply,
    },
    {
      stateStore: dependencies.stateStore,
      scopeRootDirectory: dependencies.scopeRootDirectory,
      backupDirectory: dependencies.backupDirectory,
      now: dependencies.now,
      createTransactionId: dependencies.createTransactionId,
    },
  );
}
