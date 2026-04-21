import type { ManagedInstallationState } from "../../src/domain/contracts/managed-installation-state.js";
import { validateManagedInstallationState } from "../../src/domain/contracts/validators/validate-managed-installation-state.js";

const managedInstallationStateFixture: ManagedInstallationState = {
  schemaVersion: 1,
  updatedAt: "2026-04-21T08:00:00Z",
  manifestDigest: "sha256:manifest-phase-4",
  sourceDigest: "sha256:source-phase-4",
  appliedPlanningDigest: "sha256:planning-phase-4",
  installations: [
    {
      moduleId: "ecc-core",
      sourceRef: "github:affaan-m/everything-claude-code#main",
      versionDigest: "sha256:ecc-core-v1",
      scope: "project",
      targets: ["codex-cli", "cursor"],
      status: "installed",
      planningDigest: "sha256:planning-phase-4",
      installedArtifacts: [
        "ecc-core/instruction/project-guide",
        "ecc-core/skill/react-patterns",
      ],
    },
  ],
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
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/instruction/project-guide"],
      lastAppliedTransactionId: "txn-0001",
    },
  ],
  lastSuccessfulTransaction: {
    transactionId: "txn-0001",
    appliedAt: "2026-04-21T08:00:00Z",
    planningDigest: "sha256:planning-phase-4",
    scope: "project",
    targets: ["codex-cli", "cursor"],
  },
};

describe("managed installation state", () => {
  it("records scope, targets, digests, and last successful transaction metadata", () => {
    expect(managedInstallationStateFixture.installations[0]?.scope).toBe(
      "project",
    );
    expect(managedInstallationStateFixture.installations[0]?.targets).toEqual([
      "codex-cli",
      "cursor",
    ]);
    expect(managedInstallationStateFixture.manifestDigest).toContain(
      "manifest",
    );
    expect(managedInstallationStateFixture.sourceDigest).toContain("source");
    expect(managedInstallationStateFixture.appliedPlanningDigest).toContain(
      "planning",
    );
    expect(
      managedInstallationStateFixture.lastSuccessfulTransaction?.transactionId,
    ).toBe("txn-0001");
  });

  it("validates a persisted managed installation state fixture", () => {
    const result = validateManagedInstallationState(
      managedInstallationStateFixture,
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });
});
