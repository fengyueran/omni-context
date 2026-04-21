import type {
  ManagedInstallationRecord,
  ScopeName,
  TargetId,
} from "../../domain/contracts/index.js";
import type { ManagedStateStore } from "../../state-store/managed-state-store.js";

export interface ListInstalledModulesInput {
  scopes: ScopeName[];
  target?: TargetId;
}

export interface InstalledModuleRow extends ManagedInstallationRecord {}

export interface ListInstalledModulesDependencies {
  stores: Partial<Record<ScopeName, ManagedStateStore>>;
}

/**
 * Read installed lifecycle status from managed state instead of host scanning.
 */
export async function listInstalledModules(
  input: ListInstalledModulesInput,
  dependencies: ListInstalledModulesDependencies,
): Promise<InstalledModuleRow[]> {
  const rows: InstalledModuleRow[] = [];

  for (const scope of input.scopes) {
    const store = dependencies.stores[scope];

    if (!store) {
      continue;
    }

    const state = await store.loadManagedInstallationState({ scope });

    if (!state) {
      continue;
    }

    rows.push(
      ...state.installations.filter((installation) =>
        input.target ? installation.targets.includes(input.target) : true,
      ),
    );
  }

  return rows.toSorted((left, right) => {
    const moduleComparison = left.moduleId.localeCompare(right.moduleId);

    if (moduleComparison !== 0) {
      return moduleComparison;
    }

    const scopeComparison = left.scope.localeCompare(right.scope);

    if (scopeComparison !== 0) {
      return scopeComparison;
    }

    return left.sourceRef.localeCompare(right.sourceRef);
  });
}
