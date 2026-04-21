import type { ImportConflict } from "../../domain/contracts/import-conflict.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";
import type { InteractiveResolutionDecision } from "../../domain/contracts/interactive-resolution.js";
import type { EffectiveConfigView } from "../../domain/contracts/effective-config-view.js";
import type { ResolutionDecision } from "../../domain/contracts/resolution-decision.js";
import { validateInteractiveResolutionDecision } from "../../domain/contracts/validators/validate-interactive-resolution-decision.js";
import {
  applyResolutionLedger,
  applyRecommendedResolutionActions,
  buildConflictExplanations,
  detectNameConflicts,
  detectPathConflicts,
  detectTargetSupportConflicts,
  detectVersionConflicts,
  type ResolutionLedgerEntry,
} from "../../resolution-engine/index.js";

export interface DetectAndRecommendImportConflictsResult {
  conflicts: ImportConflict[];
}

export interface ResolveImportConflictsInput {
  report: ImportReport;
  userDecisions: InteractiveResolutionDecision[];
}

export interface ResolveImportConflictsResult {
  conflicts: ImportConflict[];
  decisions: ResolutionDecision[];
  effectiveConfig: EffectiveConfigView;
  ledger: ResolutionLedgerEntry[];
}

/**
 * Detect import conflicts and attach pre-prompt recommendations from report facts.
 */
export async function detectAndRecommendImportConflicts(
  report: ImportReport,
): Promise<DetectAndRecommendImportConflictsResult> {
  const detectedConflicts = [
    ...report.conflicts.items,
    ...detectNameConflicts(report),
    ...detectPathConflicts(report),
    ...detectVersionConflicts(report),
    ...detectTargetSupportConflicts(report),
  ];

  return {
    conflicts: applyRecommendedResolutionActions(detectedConflicts),
  };
}

function assertValidUserDecisions(
  userDecisions: InteractiveResolutionDecision[],
): void {
  for (const decision of userDecisions) {
    const result = validateInteractiveResolutionDecision(decision);

    if (!result.valid) {
      throw new Error(
        `Invalid userDecisions entry. Allowed actions: skip, rename, override. ${result.errors.join("; ")}`,
      );
    }
  }
}

/**
 * Resolve import conflicts by applying explicit user decisions to the ledger.
 */
export async function resolveImportConflicts({
  report,
  userDecisions,
}: ResolveImportConflictsInput): Promise<ResolveImportConflictsResult> {
  assertValidUserDecisions(userDecisions);

  const { conflicts } = await detectAndRecommendImportConflicts(report);
  const { decisions, ledger } = applyResolutionLedger({
    conflicts,
    userDecisions,
  });
  const effectiveConfig = buildConflictExplanations(ledger, report.generatedAt);

  return {
    conflicts,
    decisions,
    effectiveConfig,
    ledger,
  };
}
