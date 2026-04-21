import type { ScopeName, TargetId } from "../domain/contracts/index.js";
import type {
  LifecycleTransaction,
  ManagedInstallationState,
  TargetPlanningReport,
} from "../domain/contracts/index.js";

export interface ManagedLifecycleSourceDescriptor {
  provider: "local" | "github";
  ref: string;
}

export interface ManagedLifecycleSession {
  scope: ScopeName;
  storedAt: string;
  planningReport: TargetPlanningReport;
  targetFilter: TargetId[];
  sources: ManagedLifecycleSourceDescriptor[];
  previousPlanningReport?: TargetPlanningReport | null;
  previousState?: ManagedInstallationState | null;
  currentState?: ManagedInstallationState | null;
  currentTransactionId?: string;
}

export interface ManagedStateQuery {
  scope: ScopeName;
}

export interface LifecycleTransactionQuery {
  scope?: ScopeName;
  target?: TargetId;
  transactionId?: string;
}

/**
 * Central persistence port shared by all lifecycle commands.
 */
export interface ManagedStateStore {
  loadManagedInstallationState(
    query: ManagedStateQuery,
  ): Promise<ManagedInstallationState | null>;
  saveManagedInstallationState(
    query: ManagedStateQuery,
    state: ManagedInstallationState,
  ): Promise<void>;
  saveLifecycleTransaction(transaction: LifecycleTransaction): Promise<void>;
  loadLifecycleTransaction(
    query: LifecycleTransactionQuery,
  ): Promise<LifecycleTransaction | null>;
  loadLastSuccessfulTransaction(
    query: ManagedStateQuery,
  ): Promise<LifecycleTransaction | null>;
  listLifecycleTransactions(
    query?: LifecycleTransactionQuery,
  ): Promise<LifecycleTransaction[]>;
  saveLifecycleSession(session: ManagedLifecycleSession): Promise<void>;
  loadLifecycleSession(
    query: ManagedStateQuery,
  ): Promise<ManagedLifecycleSession | null>;
}
