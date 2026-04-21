import { rebuildPlanFromManagedState } from "../../src/application/use-cases/rebuild-plan-from-managed-state.js";
import type {
  ImportReport,
  ManagedInstallationState,
  TargetPlanningReport,
} from "../../src/domain/contracts/index.js";
import type {
  ManagedLifecycleSession,
  ManagedStateStore,
} from "../../src/state-store/managed-state-store.js";

class StubManagedStateStore implements ManagedStateStore {
  public constructor(
    private readonly state: ManagedInstallationState | null,
    private readonly session: ManagedLifecycleSession | null,
  ) {}

  public async loadManagedInstallationState(): Promise<ManagedInstallationState | null> {
    return this.state;
  }

  public async saveManagedInstallationState(): Promise<void> {}

  public async saveLifecycleTransaction(): Promise<void> {}

  public async loadLifecycleTransaction() {
    return null;
  }

  public async loadLastSuccessfulTransaction() {
    return null;
  }

  public async listLifecycleTransactions() {
    return [];
  }

  public async saveLifecycleSession(): Promise<void> {}

  public async loadLifecycleSession(): Promise<ManagedLifecycleSession | null> {
    return this.session;
  }
}

function createSession(): ManagedLifecycleSession {
  return {
    scope: "project",
    storedAt: "2026-04-21T12:00:00.000Z",
    targetFilter: ["codex-cli", "cursor"],
    sources: [
      {
        provider: "local",
        ref: "/tmp/ecc-local",
      },
      {
        provider: "github",
        ref: "owner/repo#main",
      },
    ],
    planningReport: {
      schemaVersion: 1,
      generatedAt: "2026-04-21T12:00:00.000Z",
      manifestDigest: "sha256:stored-plan",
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
          reason: "Stored plan.",
          selectedSource: "github:owner/repo#main",
          inputArtifacts: ["ecc-core/instruction/project-guide"],
        },
      ],
      supportExplanations: [],
    },
  };
}

function createState(): ManagedInstallationState {
  return {
    schemaVersion: 1,
    updatedAt: "2026-04-21T12:00:00.000Z",
    manifestDigest: "sha256:stored-plan",
    sourceDigest: "sha256:source",
    appliedPlanningDigest: "sha256:stored-plan",
    installations: [],
    managedArtifacts: [
      {
        artifactId: "ecc-core/instruction/project-guide",
        target: "codex-cli",
        scope: "project",
        outputPath: "AGENTS.md",
        artifactType: "instruction-file",
        ownershipMode: "user-owned-overlay",
        deleteOnUninstall: false,
        reasonCode: "native-artifact-passthrough",
        selectedSource: "github:owner/repo#main",
        inputArtifacts: ["ecc-core/instruction/project-guide"],
        lastAppliedTransactionId: "txn-1",
      },
    ],
    lastSuccessfulTransaction: {
      transactionId: "txn-1",
      appliedAt: "2026-04-21T12:00:00.000Z",
      planningDigest: "sha256:stored-plan",
      scope: "project",
      targets: ["codex-cli", "cursor"],
    },
  };
}

function createImportReport(sourceRef: string): ImportReport {
  return {
    reportVersion: 1,
    generatedAt: "2026-04-21T12:05:00.000Z",
    provenance: {
      reportId: `report-${sourceRef}`,
      contractFamilyVersion: "phase-2",
      importer: "test",
      sourceFingerprint: `fingerprint-${sourceRef}`,
    },
    source: {
      snapshot: {
        provider: sourceRef.startsWith("/") ? "local" : "github",
        ref: sourceRef,
        resolvedRef: `resolved-${sourceRef}`,
        fetchedAt: "2026-04-21T12:05:00.000Z",
        metadata: {},
        entries: [],
      },
      totalEntries: 1,
      fileEntries: 1,
      directoryEntries: 0,
      textEntries: 1,
      binaryEntries: 0,
    },
    recognition: {
      mapped: {
        count: 1,
        items: [],
      },
      partial: {
        count: 0,
        items: [],
      },
      unmapped: {
        count: 0,
        items: [],
      },
      skipped: {
        count: 0,
        items: [],
      },
    },
    schema: {
      valid: true,
      checkedPackages: 1,
      errors: [],
    },
    conflicts: {
      count: 0,
      items: [],
    },
    packages: [
      {
        manifestVersion: 1,
        kind: "capability-package",
        id: sourceRef.startsWith("/") ? "local-pack" : "github-pack",
        version: "1.0.0",
        displayName: "Test Pack",
        description: "Used in rebuild tests.",
        source: {
          provider: sourceRef.startsWith("/") ? "local" : "github",
          ref: sourceRef,
        },
        artifacts: [
          {
            id: sourceRef.startsWith("/")
              ? "skill/react-patterns"
              : "instruction/project-guide",
            kind: sourceRef.startsWith("/") ? "skill" : "instruction",
            targets: sourceRef.startsWith("/")
              ? [{ target: "cursor", supportStatus: "degraded" }]
              : [{ target: "codex-cli", supportStatus: "native" }],
            payload: {
              path: sourceRef.startsWith("/")
                ? "skills/react-patterns/SKILL.md"
                : "AGENTS.md",
            },
            provenance: {
              sourceProvider: sourceRef.startsWith("/") ? "local" : "github",
              sourceRef,
            },
          },
        ],
        dependencies: [],
        compatibility: sourceRef.startsWith("/")
          ? { cursor: "degraded" }
          : { "codex-cli": "native" },
        defaults: {
          enabled: true,
          scope: "project",
          targets: sourceRef.startsWith("/")
            ? { cursor: true }
            : { "codex-cli": true },
        },
        scope: {
          targetFilter: sourceRef.startsWith("/") ? ["cursor"] : ["codex-cli"],
          precedence: ["global", "project"],
          layers: [],
        },
      },
    ],
  };
}

describe("rebuildPlanFromManagedState", () => {
  it("returns the stored planning report when refreshSources is false", async () => {
    const session = createSession();
    const report = await rebuildPlanFromManagedState(
      {
        scope: "project",
        refreshSources: false,
      },
      {
        stateStore: new StubManagedStateStore(createState(), session),
      },
    );

    expect(report.manifestDigest).toBe("sha256:stored-plan");
    expect(report.plans[0]?.artifactId).toBe(
      "ecc-core/instruction/project-guide",
    );
  });

  it("re-imports local and GitHub sources and regenerates target plans on refresh", async () => {
    const generateCalls: string[][] = [];
    const report = await rebuildPlanFromManagedState(
      {
        scope: "project",
        refreshSources: true,
      },
      {
        stateStore: new StubManagedStateStore(createState(), createSession()),
        importLocalCapabilityPackage: async ({ ref }) =>
          createImportReport(ref),
        importGithubCapabilityPackage: async ({ repo }) =>
          createImportReport(repo),
        generateTargetPlans: async ({ planningInput }) => {
          generateCalls.push(planningInput.targetFilter);

          return {
            schemaVersion: 1,
            generatedAt: "2026-04-21T12:10:00.000Z",
            manifestDigest: "sha256:rebuilt",
            targets: [...planningInput.targetFilter],
            plans: [
              {
                artifactId: "instruction/project-guide",
                artifactKind: "instruction",
                target: "codex-cli",
                supportStatus: "native",
                renderMode: "native-passthrough",
                outputPath: "AGENTS.md",
                artifactType: "instruction-file",
                ownershipMode: "user-owned-overlay",
                deleteOnUninstall: false,
                reasonCode: "native-artifact-passthrough",
                reason: "Rebuilt.",
                selectedSource: "github:owner/repo#main",
                inputArtifacts: ["instruction/project-guide"],
              },
            ],
            supportExplanations: [],
          } as TargetPlanningReport;
        },
      },
    );

    expect(generateCalls).toEqual([["codex-cli", "cursor"]]);
    expect(report.plans[0]?.artifactId).toBe("instruction/project-guide");
  });
});
