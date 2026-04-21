import type {
  LifecycleDiagnostic,
  ScopeName,
  TargetId,
  TargetPlanningReport,
} from "../../domain/contracts/index.js";
import type { ManagedStateStore } from "../../state-store/managed-state-store.js";
import {
  detectPlanningReportDrift,
  filterPlanningReportByTargets,
} from "./lifecycle-shared.js";

export interface LifecycleDoctorReport {
  scope: ScopeName;
  targetFilter?: TargetId[];
  environment: LifecycleDiagnostic[];
  trust: LifecycleDiagnostic[];
  drift: LifecycleDiagnostic[];
  ownership: LifecycleDiagnostic[];
  support: LifecycleDiagnostic[];
}

export interface RunLifecycleDoctorInput {
  scope: ScopeName;
  targetFilter?: TargetId[];
}

export interface RunLifecycleDoctorDependencies {
  stateStore: ManagedStateStore;
  scopeRootDirectory: string;
  now?: () => Date;
}

function buildTrustDiagnostics(
  report: TargetPlanningReport,
  scope: ScopeName,
): LifecycleDiagnostic[] {
  if (scope !== "project") {
    return [];
  }

  return report.plans
    .filter(
      (plan) =>
        plan.reasonCode === "project-trust-required" ||
        plan.reason.toLowerCase().includes("project trust"),
    )
    .map((plan) => ({
      severity: "warning",
      code: "project-trust-required",
      message:
        "This project-scoped Codex plan requires project trust before the rendered config takes effect.",
      path: plan.outputPath,
      artifactId: plan.artifactId,
      target: plan.target,
    }));
}

function buildOwnershipDiagnostics(
  report: TargetPlanningReport,
): LifecycleDiagnostic[] {
  return report.plans
    .filter((plan) => plan.ownershipMode === "user-owned-overlay")
    .map((plan) => ({
      severity: "info",
      code: "user-owned-overlay",
      message:
        "This path is managed as a user-owned overlay and will not be silently overwritten.",
      path: plan.outputPath,
      artifactId: plan.artifactId,
      target: plan.target,
    }));
}

function buildSupportDiagnostics(
  report: TargetPlanningReport,
): LifecycleDiagnostic[] {
  return report.plans
    .filter(
      (plan) =>
        plan.supportStatus === "degraded" ||
        plan.supportStatus === "unsupported",
    )
    .map((plan) => ({
      severity: plan.supportStatus === "unsupported" ? "warning" : "info",
      code: plan.reasonCode,
      message: plan.reason,
      path: plan.outputPath,
      artifactId: plan.artifactId,
      target: plan.target,
    }));
}

/**
 * Gather lifecycle diagnostics without applying any filesystem changes.
 */
export async function runLifecycleDoctor(
  input: RunLifecycleDoctorInput,
  dependencies: RunLifecycleDoctorDependencies,
): Promise<LifecycleDoctorReport> {
  const state = await dependencies.stateStore.loadManagedInstallationState({
    scope: input.scope,
  });
  const session = await dependencies.stateStore.loadLifecycleSession({
    scope: input.scope,
  });
  const environment: LifecycleDiagnostic[] = state
    ? [
        {
          severity: "info",
          code: "managed-state-loaded",
          message: "Managed lifecycle state loaded successfully.",
        },
      ]
    : [
        {
          severity: "error",
          code: "managed-state-missing",
          message: "Managed lifecycle state is missing for the selected scope.",
        },
      ];
  const report = filterPlanningReportByTargets(
    session?.planningReport ?? {
      schemaVersion: 1,
      generatedAt: (dependencies.now ?? (() => new Date()))().toISOString(),
      manifestDigest: state?.manifestDigest ?? "sha256:empty",
      targets: input.targetFilter ?? [],
      plans: [],
      supportExplanations: [],
    },
    input.targetFilter,
  );

  return {
    scope: input.scope,
    targetFilter: input.targetFilter,
    environment,
    trust: buildTrustDiagnostics(report, input.scope),
    drift: await detectPlanningReportDrift(
      report,
      dependencies.scopeRootDirectory,
    ),
    ownership: buildOwnershipDiagnostics(report),
    support: buildSupportDiagnostics(report),
  };
}
