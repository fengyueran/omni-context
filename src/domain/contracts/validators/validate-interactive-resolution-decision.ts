import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  Ajv2020,
  type ErrorObject,
  type ValidateFunction,
} from "ajv/dist/2020.js";

import type { InteractiveResolutionDecision } from "../interactive-resolution.js";

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function loadJsonSchema(relativePath: string): Record<string, unknown> {
  const absolutePath = fileURLToPath(new URL(relativePath, import.meta.url));
  const fileContents = readFileSync(absolutePath, "utf8");

  return JSON.parse(fileContents) as Record<string, unknown>;
}

const ajv = new Ajv2020({
  allErrors: true,
  strict: false,
});

const interactiveResolutionSchema = loadJsonSchema(
  "../../../../schema/interactive-resolution.schema.json",
);

ajv.addSchema(interactiveResolutionSchema);

const interactiveResolutionSchemaId =
  "https://omni-context.dev/schema/interactive-resolution.schema.json";

const validateInteractiveResolutionSchema = ajv.getSchema(
  interactiveResolutionSchemaId,
) as ValidateFunction<InteractiveResolutionDecision>;

function getAction(input: unknown): string | undefined {
  if (!input || typeof input !== "object" || !("action" in input)) {
    return undefined;
  }

  const action = (input as { action?: unknown }).action;

  return typeof action === "string" ? action : undefined;
}

function toErrorMessages(
  errors: ErrorObject[] | null | undefined,
  input: unknown,
): string[] {
  if (!errors) {
    return [];
  }

  const action = getAction(input);
  const actionDetail = action ? ` action=${action}` : "";

  return errors.map((error) => {
    const instancePath = error.instancePath || "/";

    return `instancePath=${instancePath} schemaPath=${error.schemaPath} ${error.message ?? "validation error"}${actionDetail}`;
  });
}

/**
 * Validate a user-selected interactive resolution decision against Phase 2 actions.
 */
export function validateInteractiveResolutionDecision(
  input: unknown,
): ValidationResult {
  const valid = validateInteractiveResolutionSchema(input);

  return {
    valid,
    errors: valid
      ? []
      : toErrorMessages(validateInteractiveResolutionSchema.errors, input),
  };
}
