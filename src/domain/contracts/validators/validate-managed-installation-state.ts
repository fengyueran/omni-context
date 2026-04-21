import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  Ajv2020,
  type ErrorObject,
  type ValidateFunction,
} from "ajv/dist/2020.js";

import type { ManagedInstallationState } from "../managed-installation-state.js";

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const schemaFiles = [
  "../../../../schema/managed-installation-state.schema.json",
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

const managedInstallationStateSchemaId =
  "https://omni-context.dev/schema/managed-installation-state.schema.json";

const validateManagedInstallationStateSchema = ajv.getSchema(
  managedInstallationStateSchemaId,
) as ValidateFunction<ManagedInstallationState>;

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
 * Validate persisted managed installation state before lifecycle commands reuse it.
 */
export function validateManagedInstallationState(
  input: unknown,
): ValidationResult {
  const valid = validateManagedInstallationStateSchema(input);

  return {
    valid,
    errors: valid
      ? []
      : toErrorMessages(validateManagedInstallationStateSchema.errors),
  };
}
