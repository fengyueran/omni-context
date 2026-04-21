import type {
  ImportReport,
  ManagedArtifactRecord,
  ScopeName,
  TargetId,
  TargetPlanningReport,
} from "../../domain/contracts/index.js";
import type { ManagedStateStore } from "../../state-store/managed-state-store.js";
import { generateTargetPlans as defaultGenerateTargetPlans } from "./generate-target-plans.js";
import { importGithubCapabilityPackage as defaultImportGithubCapabilityPackage } from "./import-github-capability-package.js";
import { importLocalCapabilityPackage as defaultImportLocalCapabilityPackage } from "./import-local-capability-package.js";
import { filterPlanningReportByTargets } from "./lifecycle-shared.js";
import {
  createPlannerDependencies,
  createPlanningInputFromImportReports,
} from "./planning-support.js";

export interface RebuildPlanFromManagedStateInput {
  scope: ScopeName;
  targetFilter?: TargetId[];
  refreshSources?: boolean;
}

export interface RebuildPlanFromManagedStateDependencies {
  stateStore: ManagedStateStore;
  importLocalCapabilityPackage?: typeof defaultImportLocalCapabilityPackage;
  importGithubCapabilityPackage?: typeof defaultImportGithubCapabilityPackage;
  generateTargetPlans?: typeof defaultGenerateTargetPlans;
  now?: () => Date;
}

function reconstructReportFromState(input: {
  manifestDigest: string;
  targets: TargetId[];
  managedArtifacts: ManagedArtifactRecord[];
}): TargetPlanningReport {
  return {
    schemaVersion: 1,
    generatedAt: new Date("2026-04-21T00:00:00.000Z").toISOString(),
    manifestDigest: input.manifestDigest,
    targets: input.targets,
    plans: input.managedArtifacts.map((artifact: ManagedArtifactRecord) => ({
      artifactId: artifact.artifactId,
      artifactKind: "instruction",
      target: artifact.target,
      supportStatus: "translated",
      renderMode: "translated-file",
      outputPath: artifact.outputPath,
      artifactType: artifact.artifactType,
      ownershipMode: artifact.ownershipMode,
      deleteOnUninstall: artifact.deleteOnUninstall,
      reasonCode: artifact.reasonCode,
      reason: "Reconstructed from managed lifecycle state.",
      selectedSource: artifact.selectedSource,
      inputArtifacts: [...artifact.inputArtifacts],
    })),
    supportExplanations: [],
  };
}

/**
 * Rebuild the desired planning report from persisted managed lifecycle state.
 */
export async function rebuildPlanFromManagedState(
  input: RebuildPlanFromManagedStateInput,
  dependencies: RebuildPlanFromManagedStateDependencies,
): Promise<TargetPlanningReport> {
  const session = await dependencies.stateStore.loadLifecycleSession({
    scope: input.scope,
  });

  if (!input.refreshSources && session) {
    return filterPlanningReportByTargets(
      session.planningReport,
      input.targetFilter,
    );
  }

  const state = await dependencies.stateStore.loadManagedInstallationState({
    scope: input.scope,
  });

  if (!state) {
    throw new Error(
      `No managed installation state found for scope: ${input.scope}`,
    );
  }

  const targetFilter = input.targetFilter ??
    state.lastSuccessfulTransaction?.targets ?? ["codex-cli", "cursor"];

  if (!input.refreshSources || !session || session.sources.length === 0) {
    return filterPlanningReportByTargets(
      reconstructReportFromState({
        manifestDigest: state.manifestDigest,
        targets: targetFilter,
        managedArtifacts: state.managedArtifacts,
      }),
      input.targetFilter,
    );
  }

  const importLocalCapabilityPackage =
    dependencies.importLocalCapabilityPackage ??
    defaultImportLocalCapabilityPackage;
  const importGithubCapabilityPackage =
    dependencies.importGithubCapabilityPackage ??
    defaultImportGithubCapabilityPackage;
  const importedReports: ImportReport[] = [];

  for (const source of session.sources) {
    if (source.provider === "local") {
      importedReports.push(
        await importLocalCapabilityPackage({
          ref: source.ref,
        }),
      );
      continue;
    }

    importedReports.push(
      await importGithubCapabilityPackage({
        repo: source.ref,
      }),
    );
  }

  const planningInput = createPlanningInputFromImportReports({
    reports: importedReports,
    targetFilter,
  });
  const generateTargetPlans =
    dependencies.generateTargetPlans ?? defaultGenerateTargetPlans;

  return await generateTargetPlans(
    {
      planningInput,
      manifestDigest: state.manifestDigest,
      generatedAt: (dependencies.now ?? (() => new Date()))().toISOString(),
    },
    createPlannerDependencies(planningInput),
  );
}
