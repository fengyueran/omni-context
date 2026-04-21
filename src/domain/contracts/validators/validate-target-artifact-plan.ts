import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  Ajv2020,
  type ErrorObject,
  type ValidateFunction,
} from "ajv/dist/2020.js";

import type { TargetPlanningReport } from "../target-artifact-plan.js";

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const schemaFiles = [
  "../../../../schema/support-status.schema.json",
  "../../../../schema/target-artifact-plan.schema.json",
] as const;

function loadJsonSchema(relativePath: string): Record<string, unknown> {
  const absolutePath = fileURLToPath(new URL(relativePath, import.meta.url));
  const fileContents = readFileSync(absolutePath, "utf8");

  return JSON.parse(fileContents) as Record<string, unknown>;
}

const ajv = new Ajv2020({
  allErrors: true,
  strict: false,
});

for (const schemaFile of schemaFiles) {
  ajv.addSchema(loadJsonSchema(schemaFile));
}

const targetPlanningReportSchemaId =
  "https://omni-context.dev/schema/target-artifact-plan.schema.json";

const validateTargetArtifactPlanSchema = ajv.getSchema(
  targetPlanningReportSchemaId,
) as ValidateFunction<TargetPlanningReport>;

function toErrorMessages(errors: ErrorObject[] | null | undefined): string[] {
  if (!errors) {
    return [];
  }

  return errors.map((error) => {
    const instancePath = error.instancePath || "/";
    const params =
      "missingProperty" in error.params
        ? ` missingProperty=${String(error.params.missingProperty)}`
        : "";

    return `${instancePath} ${error.message ?? "validation error"}${params}`;
  });
}

/**
 * Validate a shared target planning report before any target adapter writes files.
 */
export function validateTargetArtifactPlan(input: unknown): ValidationResult {
  const valid = validateTargetArtifactPlanSchema(input);

  return {
    valid,
    errors: valid
      ? []
      : toErrorMessages(validateTargetArtifactPlanSchema.errors),
  };
}
