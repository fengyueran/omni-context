import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  Ajv2020,
  type ErrorObject,
  type ValidateFunction,
} from "ajv/dist/2020.js";

import type { LifecycleTransaction } from "../lifecycle-transaction.js";

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const schemaFiles = [
  "../../../../schema/lifecycle-transaction.schema.json",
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

const lifecycleTransactionSchemaId =
  "https://omni-context.dev/schema/lifecycle-transaction.schema.json";

const validateLifecycleTransactionSchema = ajv.getSchema(
  lifecycleTransactionSchemaId,
) as ValidateFunction<LifecycleTransaction>;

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
 * Validate lifecycle preview/apply transactions before commands persist or replay them.
 */
export function validateLifecycleTransaction(
  input: unknown,
): ValidationResult {
  const valid = validateLifecycleTransactionSchema(input);

  return {
    valid,
    errors: valid
      ? []
      : toErrorMessages(validateLifecycleTransactionSchema.errors),
  };
}
