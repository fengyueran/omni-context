import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  Ajv2020,
  type ErrorObject,
  type ValidateFunction,
} from "ajv/dist/2020.js";

import type { ResolvedLockfile } from "../resolved-lockfile.js";

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const schemaFiles = [
  "../../../../schema/support-status.schema.json",
  "../../../../schema/artifact-node.schema.json",
  "../../../../schema/scope-model.schema.json",
  "../../../../schema/capability-package.schema.json",
  "../../../../schema/resolution-decision.schema.json",
  "../../../../schema/effective-config-view.schema.json",
  "../../../../schema/resolved-lockfile.schema.json",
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

const resolvedLockfileSchemaId =
  "https://omni-context.dev/schema/resolved-lockfile.schema.json";

const validateResolvedLockfileSchema = ajv.getSchema(
  resolvedLockfileSchemaId,
) as ValidateFunction<ResolvedLockfile>;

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
 * Validate a resolved lockfile snapshot against the canonical schema family.
 */
export function validateResolvedLockfile(input: unknown): ValidationResult {
  const valid = validateResolvedLockfileSchema(input);

  return {
    valid,
    errors: valid ? [] : toErrorMessages(validateResolvedLockfileSchema.errors),
  };
}
