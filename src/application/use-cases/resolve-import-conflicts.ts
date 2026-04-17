import type { ImportConflict } from "../../domain/contracts/import-conflict.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";
import {
  applyRecommendedResolutionActions,
  detectNameConflicts,
  detectPathConflicts,
  detectTargetSupportConflicts,
  detectVersionConflicts,
} from "../../resolution-engine/index.js";

export interface DetectAndRecommendImportConflictsResult {
  conflicts: ImportConflict[];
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
