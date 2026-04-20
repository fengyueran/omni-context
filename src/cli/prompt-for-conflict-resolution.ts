import { input, select } from "@inquirer/prompts";

import type { ImportConflict } from "../domain/contracts/import-conflict.js";
import {
  type InteractiveResolutionAction,
  type InteractiveResolutionDecision,
  interactiveResolutionActions,
} from "../domain/contracts/interactive-resolution.js";
import { OmniContextError } from "../shared/errors/omni-context-error.js";

interface PromptChoice {
  name: string;
  value: InteractiveResolutionAction;
}

interface SelectPromptConfig {
  message: string;
  choices: PromptChoice[];
}

interface InputPromptConfig {
  message: string;
  default?: string;
}

export interface PromptForConflictResolutionDependencies {
  selectPrompt?: (
    config: SelectPromptConfig,
  ) => Promise<InteractiveResolutionAction>;
  inputPrompt?: (config: InputPromptConfig) => Promise<string>;
}

function isPromptCancellation(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.name === "ExitPromptError" ||
    error.message.includes("force closed the prompt") ||
    error.message.includes("SIGINT") ||
    error.message.includes("cancelled")
  );
}

function getSupportScore(supportStatus?: string): number {
  switch (supportStatus) {
    case "native":
      return 4;
    case "translated":
      return 3;
    case "degraded":
      return 2;
    case "unsupported":
      return 1;
    default:
      return 0;
  }
}

function getPreferredCandidate(
  conflict: ImportConflict,
): ImportConflict["candidates"][number] {
  const sortedCandidates = [...conflict.candidates].sort((left, right) => {
    return (
      getSupportScore(right.supportStatus) - getSupportScore(left.supportStatus)
    );
  });

  return sortedCandidates[0] ?? conflict.candidates[0];
}

function getSecondaryCandidate(
  conflict: ImportConflict,
): ImportConflict["candidates"][number] {
  const preferredCandidate = getPreferredCandidate(conflict);

  return (
    conflict.candidates.find((candidate) => {
      return candidate.source !== preferredCandidate?.source;
    }) ??
    conflict.candidates[conflict.candidates.length - 1] ??
    preferredCandidate
  );
}

function getOrderedActions(
  recommendedAction?: InteractiveResolutionAction,
): InteractiveResolutionAction[] {
  if (!recommendedAction) {
    return [...interactiveResolutionActions];
  }

  return [
    recommendedAction,
    ...interactiveResolutionActions.filter((action) => {
      return action !== recommendedAction;
    }),
  ];
}

function createActionChoices(
  conflict: ImportConflict,
): SelectPromptConfig["choices"] {
  return getOrderedActions(conflict.recommendedAction).map((action) => {
    const suffix =
      action === conflict.recommendedAction ? " (recommended)" : "";

    return {
      name: `${action}${suffix}`,
      value: action,
    };
  });
}

function createDecision(
  conflict: ImportConflict,
  action: InteractiveResolutionAction,
  finalArtifactId?: string,
): InteractiveResolutionDecision {
  const preferredCandidate = getPreferredCandidate(conflict);
  const secondaryCandidate = getSecondaryCandidate(conflict);
  const reason = `User selected ${action}.`;

  if (action === "rename") {
    return {
      conflictKey: conflict.conflictKey,
      action,
      originalArtifactId: secondaryCandidate.artifactId,
      finalArtifactId: finalArtifactId ?? secondaryCandidate.artifactId,
      reason,
    };
  }

  if (action === "skip") {
    return {
      conflictKey: conflict.conflictKey,
      action,
      artifactId: secondaryCandidate.artifactId,
      source: secondaryCandidate.source,
      reason,
    };
  }

  if (action === "override") {
    return {
      conflictKey: conflict.conflictKey,
      action,
      selectedSource: preferredCandidate.source,
      overriddenSources: conflict.candidates
        .filter((candidate) => {
          return candidate.source !== preferredCandidate.source;
        })
        .map((candidate) => candidate.source),
      reason,
    };
  }

  throw new Error(`Unsupported action: ${action satisfies never}`);
}

function createConflictMessage(conflict: ImportConflict): string {
  const candidates = conflict.candidates
    .map((candidate) => {
      return `${candidate.artifactId}@${candidate.source}`;
    })
    .join(", ");

  return `${conflict.message} [${conflict.conflictKey}] candidates=${candidates}`;
}

/**
 * Prompt for exactly one action per detected conflict and return the structured
 * Phase 2 decision handoff accepted by `resolveImportConflicts`.
 */
export async function promptForConflictResolution(
  conflicts: ImportConflict[],
  dependencies: PromptForConflictResolutionDependencies = {},
): Promise<InteractiveResolutionDecision[]> {
  const selectPrompt = dependencies.selectPrompt ?? select;
  const inputPrompt = dependencies.inputPrompt ?? input;
  const decisions: InteractiveResolutionDecision[] = [];

  try {
    for (const conflict of conflicts) {
      const action = await selectPrompt({
        message: createConflictMessage(conflict),
        choices: createActionChoices(conflict),
      });

      if (action === "rename") {
        const secondaryCandidate = getSecondaryCandidate(conflict);
        const finalArtifactId = await inputPrompt({
          message: `Enter finalArtifactId for ${secondaryCandidate.artifactId}`,
          default: `${secondaryCandidate.source}/${secondaryCandidate.artifactId}`,
        });

        decisions.push(createDecision(conflict, action, finalArtifactId));
        continue;
      }

      decisions.push(createDecision(conflict, action));
    }
  } catch (error) {
    if (isPromptCancellation(error)) {
      throw new OmniContextError("Conflict resolution cancelled by user");
    }

    throw error;
  }

  return decisions;
}
