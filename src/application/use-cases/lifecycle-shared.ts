import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import type {
  LifecycleDiagnostic,
  LifecycleTransaction,
  ManagedArtifactRecord,
  ManagedInstallationRecord,
  ManagedInstallationState,
  ScopeName,
  TargetArtifactPlan,
  TargetId,
  TargetPlanningReport,
} from "../../domain/contracts/index.js";
import type {
  ManagedLifecycleSession,
  ManagedLifecycleSourceDescriptor,
} from "../../state-store/managed-state-store.js";

const overlayStartMarker = "<!-- omni-context:start -->";
const overlayEndMarker = "<!-- omni-context:end -->";

export interface LifecyclePaths {
  scopeRootDirectory: string;
  backupDirectory: string;
}

export interface ApplyPlanningReportInput {
  report: TargetPlanningReport;
  transaction: LifecycleTransaction;
  scopeRootDirectory: string;
  backupDirectory: string;
}

function createSourceDigest(plans: TargetArtifactPlan[]): string {
  return `sha256:${createHash("sha256")
    .update(
      JSON.stringify(
        plans.map((plan) => ({
          artifactId: plan.artifactId,
          selectedSource: plan.selectedSource,
        })),
      ),
    )
    .digest("hex")}`;
}

function getModuleId(artifactId: string): string {
  return artifactId.split("/")[0] ?? artifactId;
}

function groupPlansByOutputPath(
  report: TargetPlanningReport,
): Map<string, TargetArtifactPlan[]> {
  const grouped = new Map<string, TargetArtifactPlan[]>();

  for (const plan of report.plans) {
    const plans = grouped.get(plan.outputPath) ?? [];

    plans.push(plan);
    grouped.set(plan.outputPath, plans);
  }

  return grouped;
}

function renderJsonContent(plans: TargetArtifactPlan[]): string {
  return `${JSON.stringify(
    {
      generatedBy: "omni-context",
      generatedAt: "managed-by-lifecycle",
      artifacts: plans.map((plan) => ({
        artifactId: plan.artifactId,
        artifactType: plan.artifactType,
        target: plan.target,
        selectedSource: plan.selectedSource,
        ownershipMode: plan.ownershipMode,
        reasonCode: plan.reasonCode,
      })),
    },
    null,
    2,
  )}\n`;
}

function renderTomlContent(plans: TargetArtifactPlan[]): string {
  const lines = ["# Managed by omni-context", ""];

  for (const plan of plans) {
    const escapedArtifactId = plan.artifactId.replaceAll('"', '\\"');

    lines.push(`[managed_artifacts."${escapedArtifactId}"]`);
    lines.push(`target = "${plan.target}"`);
    lines.push(`selected_source = "${plan.selectedSource}"`);
    lines.push(`ownership_mode = "${plan.ownershipMode}"`);
    lines.push(`reason_code = "${plan.reasonCode}"`);
    lines.push("");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function renderMarkdownContent(plans: TargetArtifactPlan[]): string {
  const lines = ["# Managed by omni-context", ""];

  for (const plan of plans) {
    lines.push(`## ${plan.artifactId}`);
    lines.push(`- target: ${plan.target}`);
    lines.push(`- type: ${plan.artifactType}`);
    lines.push(`- source: ${plan.selectedSource}`);
    lines.push(`- ownership: ${plan.ownershipMode}`);
    lines.push(`- reason: ${plan.reason}`);
    lines.push("");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function mergeOverlayContent(
  existingContent: string | null,
  generatedBlock: string,
): string {
  const managedBlock = [
    overlayStartMarker,
    generatedBlock.trimEnd(),
    overlayEndMarker,
    "",
  ].join("\n");

  if (existingContent === null || existingContent.length === 0) {
    return managedBlock;
  }

  const markerPattern = new RegExp(
    `${overlayStartMarker}[\\s\\S]*?${overlayEndMarker}\\n?`,
    "g",
  );

  if (markerPattern.test(existingContent)) {
    return `${existingContent.replace(markerPattern, managedBlock).trimEnd()}\n`;
  }

  return `${existingContent.trimEnd()}\n\n${managedBlock}`;
}

export function filterPlanningReportByTargets(
  report: TargetPlanningReport,
  targetFilter?: TargetId[],
): TargetPlanningReport {
  if (!targetFilter || targetFilter.length === 0) {
    return report;
  }

  return {
    ...report,
    targets: report.targets.filter((target) => targetFilter.includes(target)),
    plans: report.plans.filter((plan) => targetFilter.includes(plan.target)),
    supportExplanations: report.supportExplanations.filter((explanation) =>
      targetFilter.includes(explanation.target),
    ),
  };
}

export function renderManagedPathContent(plans: TargetArtifactPlan[]): string {
  const outputPath = plans[0]?.outputPath ?? "";

  if (outputPath.endsWith(".json")) {
    return renderJsonContent(plans);
  }

  if (outputPath.endsWith(".toml")) {
    return renderTomlContent(plans);
  }

  return renderMarkdownContent(plans);
}

async function readExistingContent(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

async function ensureBackupForPath(
  absolutePath: string,
  transaction: LifecycleTransaction,
  backupDirectory: string,
): Promise<LifecycleTransaction["backupPointers"][number] | null> {
  try {
    await stat(absolutePath);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return null;
    }

    throw error;
  }

  const snapshotPath = join(
    backupDirectory,
    transaction.transactionId,
    absolutePath
      .replaceAll(":", "")
      .replaceAll("\\", "/")
      .replaceAll("/", "__"),
  );

  await mkdir(dirname(snapshotPath), { recursive: true });
  await copyFile(absolutePath, snapshotPath);

  return {
    path: absolutePath,
    snapshotPath,
  };
}

export async function applyPlanningReportTransaction({
  report,
  transaction,
  scopeRootDirectory,
  backupDirectory,
}: ApplyPlanningReportInput): Promise<LifecycleTransaction> {
  const groupedPlans = groupPlansByOutputPath(report);
  const touchedPaths = new Set(transaction.touchedPaths);
  const backupPointers = [...transaction.backupPointers];

  for (const relativePath of touchedPaths) {
    const absolutePath = resolve(scopeRootDirectory, relativePath);
    const existingContent = await readExistingContent(absolutePath);
    const backupPointer = await ensureBackupForPath(
      absolutePath,
      transaction,
      backupDirectory,
    );

    if (backupPointer) {
      backupPointers.push(backupPointer);
    }

    const desiredPlans = groupedPlans.get(relativePath) ?? [];

    if (desiredPlans.length === 0) {
      await rm(absolutePath, { force: true });
      continue;
    }

    const renderedContent = renderManagedPathContent(desiredPlans);
    const shouldMergeOverlay = desiredPlans.some(
      (plan) => plan.ownershipMode === "user-owned-overlay",
    );
    const nextContent = shouldMergeOverlay
      ? mergeOverlayContent(existingContent, renderedContent)
      : renderedContent;

    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, nextContent, "utf8");
  }

  return {
    ...transaction,
    backupPointers,
    status: "applied",
  };
}

export async function detectPlanningReportDrift(
  report: TargetPlanningReport,
  scopeRootDirectory: string,
): Promise<LifecycleDiagnostic[]> {
  const groupedPlans = groupPlansByOutputPath(report);
  const diagnostics: LifecycleDiagnostic[] = [];

  for (const [relativePath, plans] of groupedPlans.entries()) {
    const absolutePath = resolve(scopeRootDirectory, relativePath);
    const existingContent = await readExistingContent(absolutePath);

    if (existingContent === null) {
      diagnostics.push({
        severity: "warning",
        code: "managed-path-missing",
        message: "Managed path is missing from the target environment.",
        path: relativePath,
        artifactId: plans[0]?.artifactId,
        target: plans[0]?.target,
      });
      continue;
    }

    const expectedContent = plans.some(
      (plan) => plan.ownershipMode === "user-owned-overlay",
    )
      ? mergeOverlayContent(existingContent, renderManagedPathContent(plans))
      : renderManagedPathContent(plans);

    if (existingContent !== expectedContent) {
      diagnostics.push({
        severity: plans.some(
          (plan) => plan.ownershipMode === "user-owned-overlay",
        )
          ? "info"
          : "warning",
        code: plans.some((plan) => plan.ownershipMode === "user-owned-overlay")
          ? "overlay-drift-detected"
          : "managed-path-drifted",
        message: plans.some(
          (plan) => plan.ownershipMode === "user-owned-overlay",
        )
          ? "User-owned overlay diverged from the managed block."
          : "Managed path content drifted from the desired rendered output.",
        path: relativePath,
        artifactId: plans[0]?.artifactId,
        target: plans[0]?.target,
      });
    }
  }

  return diagnostics;
}

export function markTransactionDrifted(
  transaction: LifecycleTransaction,
  report: TargetPlanningReport,
  diagnostics: LifecycleDiagnostic[],
): LifecycleTransaction {
  const driftedPaths = new Set(
    diagnostics
      .filter(
        (diagnostic) =>
          diagnostic.code === "managed-path-missing" ||
          diagnostic.code === "managed-path-drifted",
      )
      .map((diagnostic) => diagnostic.path)
      .filter((path): path is string => typeof path === "string"),
  );

  const groupedPlans = groupPlansByOutputPath(report);
  const rows = transaction.rows.map((row) => {
    if (row.action !== "keep" || !driftedPaths.has(row.outputPath)) {
      return row;
    }

    const group = groupedPlans.get(row.outputPath) ?? [];
    const missingPath = group.every(
      (plan) => plan.ownershipMode !== "user-owned-overlay",
    );

    return {
      ...row,
      action: missingPath ? ("update" as const) : ("keep" as const),
    };
  });

  return {
    ...transaction,
    rows,
    touchedPaths: [
      ...new Set(
        rows
          .filter((row) => row.action !== "keep")
          .map((row) => row.outputPath),
      ),
    ],
    diagnostics: [...transaction.diagnostics, ...diagnostics],
  };
}

export function deriveManagedInstallationState(input: {
  report: TargetPlanningReport;
  scope: ScopeName;
  transactionId: string;
  updatedAt: string;
}): ManagedInstallationState {
  const moduleMap = new Map<string, ManagedInstallationRecord>();
  const managedArtifacts: ManagedArtifactRecord[] = input.report.plans.map(
    (plan) => ({
      artifactId: plan.artifactId,
      target: plan.target,
      scope: input.scope,
      outputPath: plan.outputPath,
      artifactType: plan.artifactType,
      ownershipMode: plan.ownershipMode,
      deleteOnUninstall: plan.deleteOnUninstall,
      reasonCode: plan.reasonCode,
      selectedSource: plan.selectedSource,
      inputArtifacts: [...plan.inputArtifacts],
      lastAppliedTransactionId: input.transactionId,
    }),
  );

  for (const plan of input.report.plans) {
    const moduleId = getModuleId(plan.artifactId);
    const existing = moduleMap.get(moduleId);

    if (existing) {
      existing.targets = [...new Set([...existing.targets, plan.target])];
      existing.installedArtifacts = [
        ...new Set([...existing.installedArtifacts, plan.artifactId]),
      ];
      continue;
    }

    moduleMap.set(moduleId, {
      moduleId,
      sourceRef: plan.selectedSource,
      versionDigest: input.report.manifestDigest,
      scope: input.scope,
      targets: [plan.target],
      status: "installed",
      planningDigest: input.report.manifestDigest,
      installedArtifacts: [plan.artifactId],
    });
  }

  return {
    schemaVersion: 1,
    updatedAt: input.updatedAt,
    manifestDigest: input.report.manifestDigest,
    sourceDigest: createSourceDigest(input.report.plans),
    appliedPlanningDigest: input.report.manifestDigest,
    installations: [...moduleMap.values()].sort((left, right) =>
      left.moduleId.localeCompare(right.moduleId),
    ),
    managedArtifacts,
    lastSuccessfulTransaction: {
      transactionId: input.transactionId,
      appliedAt: input.updatedAt,
      planningDigest: input.report.manifestDigest,
      scope: input.scope,
      targets: [...input.report.targets],
    },
  };
}

export function createEmptyManagedInstallationState(input: {
  scope: ScopeName;
  updatedAt: string;
}): ManagedInstallationState {
  return {
    schemaVersion: 1,
    updatedAt: input.updatedAt,
    manifestDigest: "sha256:empty",
    sourceDigest: "sha256:empty",
    appliedPlanningDigest: "sha256:empty",
    installations: [],
    managedArtifacts: [],
    lastSuccessfulTransaction: null,
  };
}

function parseSelectedSource(
  selectedSource: string,
): ManagedLifecycleSourceDescriptor | null {
  const separatorIndex = selectedSource.indexOf(":");

  if (separatorIndex <= 0) {
    return null;
  }

  const provider = selectedSource.slice(0, separatorIndex);
  const ref = selectedSource.slice(separatorIndex + 1);

  if ((provider !== "local" && provider !== "github") || ref.length === 0) {
    return null;
  }

  return {
    provider,
    ref,
  };
}

export function deriveManagedLifecycleSession(input: {
  scope: ScopeName;
  report: TargetPlanningReport;
  storedAt: string;
  previousPlanningReport?: TargetPlanningReport | null;
  previousState?: ManagedInstallationState | null;
  currentState?: ManagedInstallationState | null;
  currentTransactionId?: string;
}): ManagedLifecycleSession {
  const sources = [
    ...new Map(
      input.report.plans
        .map((plan) => parseSelectedSource(plan.selectedSource))
        .filter(
          (source): source is ManagedLifecycleSourceDescriptor =>
            source !== null,
        )
        .map((source) => [`${source.provider}:${source.ref}`, source]),
    ).values(),
  ];

  return {
    scope: input.scope,
    storedAt: input.storedAt,
    planningReport: input.report,
    targetFilter: [...input.report.targets],
    sources,
    previousPlanningReport: input.previousPlanningReport ?? null,
    previousState: input.previousState ?? null,
    currentState: input.currentState ?? null,
    currentTransactionId: input.currentTransactionId,
  };
}
