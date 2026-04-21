import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

import type {
  LifecycleTransaction,
  ManagedInstallationState,
} from "../domain/contracts/index.js";
import {
  validateLifecycleTransaction,
  validateManagedInstallationState,
} from "../domain/contracts/index.js";
import type {
  LifecycleTransactionQuery,
  ManagedLifecycleSession,
  ManagedStateQuery,
  ManagedStateStore,
} from "./managed-state-store.js";

function ensureValidManagedState(state: ManagedInstallationState): void {
  const validation = validateManagedInstallationState(state);

  if (!validation.valid) {
    throw new Error(
      `Invalid managed installation state: ${validation.errors.join("; ")}`,
    );
  }
}

function ensureValidLifecycleTransaction(
  transaction: LifecycleTransaction,
): void {
  const validation = validateLifecycleTransaction(transaction);

  if (!validation.valid) {
    throw new Error(
      `Invalid lifecycle transaction: ${validation.errors.join("; ")}`,
    );
  }
}

function parseJson<T>(value: unknown): T {
  if (typeof value !== "string") {
    throw new Error("Expected JSON string from state store row.");
  }

  return JSON.parse(value) as T;
}

/**
 * SQLite-backed lifecycle store implemented with Node 24 `node:sqlite`.
 */
export class SqliteManagedStateStore implements ManagedStateStore {
  private readonly database: DatabaseSync;

  public constructor(private readonly databasePath: string) {
    this.database = new DatabaseSync(databasePath);
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS managed_states (
        scope TEXT PRIMARY KEY,
        state_json TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS lifecycle_transactions (
        transaction_id TEXT PRIMARY KEY,
        scope TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL,
        targets_json TEXT NOT NULL,
        transaction_json TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS lifecycle_sessions (
        scope TEXT PRIMARY KEY,
        stored_at TEXT NOT NULL,
        session_json TEXT NOT NULL
      ) STRICT;
    `);
  }

  public static async create(
    databasePath: string,
  ): Promise<SqliteManagedStateStore> {
    await mkdir(dirname(databasePath), { recursive: true });

    return new SqliteManagedStateStore(databasePath);
  }

  public close(): void {
    this.database.close();
  }

  public async loadManagedInstallationState(
    query: ManagedStateQuery,
  ): Promise<ManagedInstallationState | null> {
    const row = this.database
      .prepare("SELECT state_json FROM managed_states WHERE scope = ?")
      .get(query.scope) as { state_json?: string } | undefined;

    if (!row?.state_json) {
      return null;
    }

    return parseJson<ManagedInstallationState>(row.state_json);
  }

  public async saveManagedInstallationState(
    query: ManagedStateQuery,
    state: ManagedInstallationState,
  ): Promise<void> {
    ensureValidManagedState(state);
    this.database
      .prepare(
        `
          INSERT INTO managed_states (scope, state_json)
          VALUES (?, ?)
          ON CONFLICT(scope) DO UPDATE SET state_json = excluded.state_json
        `,
      )
      .run(query.scope, JSON.stringify(state));
  }

  public async saveLifecycleTransaction(
    transaction: LifecycleTransaction,
  ): Promise<void> {
    ensureValidLifecycleTransaction(transaction);
    this.database
      .prepare(
        `
          INSERT INTO lifecycle_transactions (
            transaction_id,
            scope,
            created_at,
            status,
            targets_json,
            transaction_json
          )
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(transaction_id) DO UPDATE SET
            scope = excluded.scope,
            created_at = excluded.created_at,
            status = excluded.status,
            targets_json = excluded.targets_json,
            transaction_json = excluded.transaction_json
        `,
      )
      .run(
        transaction.transactionId,
        transaction.scope,
        transaction.createdAt,
        transaction.status,
        JSON.stringify(transaction.targets),
        JSON.stringify(transaction),
      );
  }

  public async loadLifecycleTransaction(
    query: LifecycleTransactionQuery,
  ): Promise<LifecycleTransaction | null> {
    if (query.transactionId) {
      const row = this.database
        .prepare(
          "SELECT transaction_json FROM lifecycle_transactions WHERE transaction_id = ?",
        )
        .get(query.transactionId) as { transaction_json?: string } | undefined;

      return row?.transaction_json
        ? parseJson<LifecycleTransaction>(row.transaction_json)
        : null;
    }

    const transactions = await this.listLifecycleTransactions(query);

    return transactions[0] ?? null;
  }

  public async loadLastSuccessfulTransaction(
    query: ManagedStateQuery,
  ): Promise<LifecycleTransaction | null> {
    const row = this.database
      .prepare(
        `
          SELECT transaction_json
          FROM lifecycle_transactions
          WHERE scope = ? AND status = 'applied'
          ORDER BY created_at DESC
          LIMIT 1
        `,
      )
      .get(query.scope) as { transaction_json?: string } | undefined;

    return row?.transaction_json
      ? parseJson<LifecycleTransaction>(row.transaction_json)
      : null;
  }

  public async listLifecycleTransactions(
    query: LifecycleTransactionQuery = {},
  ): Promise<LifecycleTransaction[]> {
    const rows = this.database
      .prepare(
        `
          SELECT transaction_json
          FROM lifecycle_transactions
          ORDER BY created_at DESC, transaction_id DESC
        `,
      )
      .all() as Array<{ transaction_json: string }>;

    return rows
      .map((row) => parseJson<LifecycleTransaction>(row.transaction_json))
      .filter((transaction) =>
        query.scope ? transaction.scope === query.scope : true,
      )
      .filter((transaction) =>
        query.target ? transaction.targets.includes(query.target) : true,
      );
  }

  public async saveLifecycleSession(
    session: ManagedLifecycleSession,
  ): Promise<void> {
    this.database
      .prepare(
        `
          INSERT INTO lifecycle_sessions (scope, stored_at, session_json)
          VALUES (?, ?, ?)
          ON CONFLICT(scope) DO UPDATE SET
            stored_at = excluded.stored_at,
            session_json = excluded.session_json
        `,
      )
      .run(session.scope, session.storedAt, JSON.stringify(session));
  }

  public async loadLifecycleSession(
    query: ManagedStateQuery,
  ): Promise<ManagedLifecycleSession | null> {
    const row = this.database
      .prepare("SELECT session_json FROM lifecycle_sessions WHERE scope = ?")
      .get(query.scope) as { session_json?: string } | undefined;

    return row?.session_json
      ? parseJson<ManagedLifecycleSession>(row.session_json)
      : null;
  }
}
