import type {
  ImportConflict,
  ImportConflictType,
} from "../../domain/contracts/import-conflict.js";
import type { InteractiveResolutionAction } from "../../domain/contracts/interactive-resolution.js";

const recommendationByType: Record<
  ImportConflictType,
  InteractiveResolutionAction
> = {
  name: "rename",
  path: "skip",
  version: "skip",
  "target-support": "override",
};

/**
 * Recommend the first safe resolution action available before user prompting.
 */
export function recommendResolutionAction(
  conflict: ImportConflict,
): InteractiveResolutionAction {
  if (conflict.type === "path" && conflict.severity === "hard-fail") {
    return "skip";
  }

  return recommendationByType[conflict.type];
}

/**
 * Attach a deterministic recommendation to each detected conflict fact.
 */
export function applyRecommendedResolutionActions(
  conflicts: ImportConflict[],
): ImportConflict[] {
  return conflicts.map((conflict) => {
    return {
      ...conflict,
      recommendedAction: recommendResolutionAction(conflict),
    };
  });
}
