import type {
  LifecycleDiagnostic,
  LifecycleTransaction,
  LifecycleTransactionRow,
  ManagedArtifactRecord,
  ManagedInstallationState,
  TargetArtifactPlan,
  TargetPlanningReport,
} from "../../domain/contracts/index.js";
import type { ScopeName } from "../../domain/contracts/scope-model.js";

export interface BuildTransactionPreviewInput {
  report: TargetPlanningReport;
  transactionId: string;
  createdAt: string;
  scope?: ScopeName;
  state?: ManagedInstallationState | null;
}

function sortRows(rows: LifecycleTransactionRow[]): LifecycleTransactionRow[] {
  return [...rows].sort((left, right) => {
    const targetComparison = left.target.localeCompare(right.target);

    if (targetComparison !== 0) {
      return targetComparison;
    }

    const pathComparison = left.outputPath.localeCompare(right.outputPath);

    if (pathComparison !== 0) {
      return pathComparison;
    }

    return left.artifactId.localeCompare(right.artifactId);
  });
}

function createManagedArtifactKey(input: {
  target: string;
  outputPath: string;
  artifactId: string;
}): string {
  return `${input.target}::${input.outputPath}::${input.artifactId}`;
}

function createRowFromPlan(
  plan: TargetArtifactPlan,
  scope: ScopeName,
  action: LifecycleTransactionRow["action"],
): LifecycleTransactionRow {
  return {
    artifactId: plan.artifactId,
    target: plan.target,
    scope,
    action,
    outputPath: plan.outputPath,
    artifactType: plan.artifactType,
    ownershipMode: plan.ownershipMode,
    deleteOnUninstall: plan.deleteOnUninstall,
    reasonCode: plan.reasonCode,
    reason: plan.reason,
    selectedSource: plan.selectedSource,
    inputArtifacts: [...plan.inputArtifacts],
  };
}

function createDeleteRow(
  artifact: ManagedArtifactRecord,
): LifecycleTransactionRow {
  return {
    artifactId: artifact.artifactId,
    target: artifact.target,
    scope: artifact.scope,
    action: "delete",
    outputPath: artifact.outputPath,
    artifactType: artifact.artifactType,
    ownershipMode: artifact.ownershipMode,
    deleteOnUninstall: artifact.deleteOnUninstall,
    reasonCode: artifact.reasonCode,
    reason: "Managed artifact no longer exists in the desired planning report.",
    selectedSource: artifact.selectedSource,
    inputArtifacts: [...artifact.inputArtifacts],
  };
}

function canDeleteManagedArtifact(artifact: ManagedArtifactRecord): boolean {
  if (artifact.deleteOnUninstall) {
    return true;
  }

  return artifact.ownershipMode === "authoritative-state";
}

function didPlanChange(
  plan: TargetArtifactPlan,
  previousArtifact: ManagedArtifactRecord,
): boolean {
  return (
    plan.artifactId !== previousArtifact.artifactId ||
    plan.artifactType !== previousArtifact.artifactType ||
    plan.ownershipMode !== previousArtifact.ownershipMode ||
    plan.deleteOnUninstall !== previousArtifact.deleteOnUninstall ||
    plan.reasonCode !== previousArtifact.reasonCode ||
    plan.selectedSource !== previousArtifact.selectedSource ||
    plan.inputArtifacts.join("::") !==
      previousArtifact.inputArtifacts.join("::")
  );
}

function dedupePaths(rows: LifecycleTransactionRow[]): string[] {
  return [
    ...new Set(
      rows.filter((row) => row.action !== "keep").map((row) => row.outputPath),
    ),
  ];
}

/**
 * Build a deterministic lifecycle preview from a target planning report and
 * an optional prior managed state snapshot.
 */
export function buildTransactionPreview({
  report,
  transactionId,
  createdAt,
  scope = "project",
  state = null,
}: BuildTransactionPreviewInput): LifecycleTransaction {
  const diagnostics: LifecycleDiagnostic[] = [];
  const previousArtifacts = new Map<string, ManagedArtifactRecord>();

  for (const artifact of state?.managedArtifacts ?? []) {
    previousArtifacts.set(
      createManagedArtifactKey({
        target: artifact.target,
        outputPath: artifact.outputPath,
        artifactId: artifact.artifactId,
      }),
      artifact,
    );
  }

  const desiredRows = report.plans.map((plan) => {
    const artifactKey = createManagedArtifactKey({
      target: plan.target,
      outputPath: plan.outputPath,
      artifactId: plan.artifactId,
    });
    const previousArtifact = previousArtifacts.get(artifactKey);

    if (!previousArtifact) {
      return createRowFromPlan(plan, scope, "create");
    }

    previousArtifacts.delete(artifactKey);

    return createRowFromPlan(
      plan,
      previousArtifact.scope,
      didPlanChange(plan, previousArtifact) ? "update" : "keep",
    );
  });

  for (const artifact of previousArtifacts.values()) {
    if (canDeleteManagedArtifact(artifact)) {
      desiredRows.push(createDeleteRow(artifact));
      continue;
    }

    diagnostics.push({
      severity: "warning",
      code: "unmanaged-overlay-preserved",
      message:
        "Skipping delete preview for a managed overlay that cannot be safely removed automatically.",
      path: artifact.outputPath,
      artifactId: artifact.artifactId,
      target: artifact.target,
    });
  }

  if (state?.lastSuccessfulTransaction) {
    diagnostics.push({
      severity: "info",
      code: "previous-transaction-loaded",
      message:
        "Preview reused metadata from the last successful managed lifecycle transaction.",
    });
  }

  const rows = sortRows(desiredRows);

  return {
    schemaVersion: 1,
    transactionId,
    createdAt,
    planningDigest: report.manifestDigest,
    scope,
    targets: [...report.targets],
    rows,
    touchedPaths: dedupePaths(rows),
    backupPointers: [],
    status: "preview",
    diagnostics,
    previousTransactionId: state?.lastSuccessfulTransaction?.transactionId,
  };
}
