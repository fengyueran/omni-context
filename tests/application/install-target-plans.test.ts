import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { installTargetPlans } from "../../src/application/use-cases/install-target-plans.js";
import type {
  LifecycleTransaction,
  ManagedInstallationState,
  TargetPlanningReport,
} from "../../src/domain/contracts/index.js";
import type {
  ManagedLifecycleSession,
  ManagedStateStore,
} from "../../src/state-store/managed-state-store.js";
import { SqliteManagedStateStore } from "../../src/state-store/sqlite-managed-state-store.js";

class InMemoryManagedStateStore implements ManagedStateStore {
  public state: ManagedInstallationState | null = null;

  public transaction: LifecycleTransaction | null = null;

  public session: ManagedLifecycleSession | null = null;

  public async loadManagedInstallationState(): Promise<ManagedInstallationState | null> {
    return this.state;
  }

  public async saveManagedInstallationState(
    _query: { scope: "project" | "global" },
    state: ManagedInstallationState,
  ): Promise<void> {
    this.state = state;
  }

  public async saveLifecycleTransaction(
    transaction: LifecycleTransaction,
  ): Promise<void> {
    this.transaction = transaction;
  }

  public async loadLifecycleTransaction(): Promise<LifecycleTransaction | null> {
    return this.transaction;
  }

  public async loadLastSuccessfulTransaction(): Promise<LifecycleTransaction | null> {
    return this.transaction?.status === "applied" ? this.transaction : null;
  }

  public async listLifecycleTransactions(): Promise<LifecycleTransaction[]> {
    return this.transaction ? [this.transaction] : [];
  }

  public async saveLifecycleSession(
    session: ManagedLifecycleSession,
  ): Promise<void> {
    this.session = session;
  }

  public async loadLifecycleSession(): Promise<ManagedLifecycleSession | null> {
    return this.session;
  }
}

function createPlanningReport(): TargetPlanningReport {
  return {
    schemaVersion: 1,
    generatedAt: "2026-04-21T10:00:00.000Z",
    manifestDigest: "sha256:install-phase4",
    targets: ["codex-cli", "cursor"],
    plans: [
      {
        artifactId: "ecc-core/instruction/project-guide",
        artifactKind: "instruction",
        target: "codex-cli",
        supportStatus: "native",
        renderMode: "native-passthrough",
        outputPath: "AGENTS.md",
        artifactType: "instruction-file",
        ownershipMode: "user-owned-overlay",
        deleteOnUninstall: false,
        reasonCode: "native-artifact-passthrough",
        reason: "Native instruction surface.",
        selectedSource: "github:affaan-m/everything-claude-code#main",
        inputArtifacts: ["ecc-core/instruction/project-guide"],
      },
      {
        artifactId: "ecc-core/mcp/context7",
        artifactKind: "mcp-server",
        target: "codex-cli",
        supportStatus: "translated",
        renderMode: "translated-file",
        outputPath: ".codex/config.toml",
        artifactType: "toml-config-entry",
        ownershipMode: "generated-artifact",
        deleteOnUninstall: true,
        reasonCode: "mcp-entry-rendered-into-shared-config",
        reason: "Rendered into shared config.",
        selectedSource: "local:/tmp/ecc-sample",
        inputArtifacts: ["ecc-core/mcp/context7"],
      },
    ],
    supportExplanations: [],
  };
}

describe("installTargetPlans", () => {
  it("returns a dry-run preview when no prior state exists", async () => {
    const store = new InMemoryManagedStateStore();
    const workingDirectory = await mkdtemp(join(tmpdir(), "omni-install-"));
    const result = await installTargetPlans(
      {
        report: createPlanningReport(),
        scope: "project",
        apply: false,
      },
      {
        stateStore: store,
        scopeRootDirectory: workingDirectory,
        backupDirectory: join(workingDirectory, ".omni-context", "backups"),
        now: () => new Date("2026-04-21T10:05:00.000Z"),
        createTransactionId: () => "txn-preview-1",
      },
    );

    expect(result.applied).toBe(false);
    expect(result.transaction.status).toBe("preview");
    expect(result.transaction.rows.map((row) => row.action)).toEqual([
      "create",
      "create",
    ]);
    expect(store.state).toBeNull();
    expect(store.transaction?.transactionId).toBe("txn-preview-1");
  });

  it("persists managed state, writes files, and records backups only after apply succeeds", async () => {
    const store = new InMemoryManagedStateStore();
    const workingDirectory = await mkdtemp(join(tmpdir(), "omni-install-"));

    await mkdir(join(workingDirectory, ".codex"), { recursive: true });
    await writeFile(
      join(workingDirectory, ".codex/config.toml"),
      "legacy = true\n",
      "utf8",
    );

    const result = await installTargetPlans(
      {
        report: createPlanningReport(),
        scope: "project",
        apply: true,
      },
      {
        stateStore: store,
        scopeRootDirectory: workingDirectory,
        backupDirectory: join(workingDirectory, ".omni-context", "backups"),
        now: () => new Date("2026-04-21T10:10:00.000Z"),
        createTransactionId: () => "txn-apply-1",
      },
    );

    const renderedAgents = await readFile(
      join(workingDirectory, "AGENTS.md"),
      "utf8",
    );
    const renderedConfig = await readFile(
      join(workingDirectory, ".codex/config.toml"),
      "utf8",
    );

    expect(result.applied).toBe(true);
    expect(result.transaction.status).toBe("applied");
    expect(store.state?.installations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "ecc-core",
          status: "installed",
        }),
      ]),
    );
    expect(store.session?.planningReport.manifestDigest).toBe(
      "sha256:install-phase4",
    );
    expect(result.createdBackups).toHaveLength(1);
    expect(renderedAgents).toContain("omni-context:start");
    expect(renderedConfig).toContain("[managed_artifacts.");
  });

  it("supports SQLite-backed state load and save for lifecycle status queries", async () => {
    const workingDirectory = await mkdtemp(
      join(tmpdir(), "omni-install-store-"),
    );
    const databasePath = join(
      workingDirectory,
      ".omni-context",
      "lifecycle.sqlite",
    );
    const store = await SqliteManagedStateStore.create(databasePath);

    try {
      const result = await installTargetPlans(
        {
          report: createPlanningReport(),
          scope: "project",
          apply: true,
        },
        {
          stateStore: store,
          scopeRootDirectory: workingDirectory,
          backupDirectory: join(workingDirectory, ".omni-context", "backups"),
          now: () => new Date("2026-04-21T10:15:00.000Z"),
          createTransactionId: () => "txn-store-1",
        },
      );
      const loadedState = await store.loadManagedInstallationState({
        scope: "project",
      });
      const loadedTransaction = await store.loadLastSuccessfulTransaction({
        scope: "project",
      });

      expect(result.applied).toBe(true);
      expect(loadedState?.lastSuccessfulTransaction?.transactionId).toBe(
        "txn-store-1",
      );
      expect(loadedTransaction?.transactionId).toBe("txn-store-1");
    } finally {
      store.close();
    }
  });
});
