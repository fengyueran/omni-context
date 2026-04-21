import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  Ajv2020,
  type ErrorObject,
  type ValidateFunction,
} from "ajv/dist/2020.js";

import type { ImportReport } from "../import-report.js";

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const schemaFiles = [
  "../../../../schema/support-status.schema.json",
  "../../../../schema/artifact-node.schema.json",
  "../../../../schema/scope-model.schema.json",
  "../../../../schema/capability-package.schema.json",
  "../../../../schema/source-snapshot.schema.json",
  "../../../../schema/import-conflict.schema.json",
  "../../../../schema/import-diagnostics.schema.json",
  "../../../../schema/import-report.schema.json",
  "../../../../schema/interactive-resolution.schema.json",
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

const importReportSchemaId =
  "https://omni-context.dev/schema/import-report.schema.json";

const validateImportReportSchema = ajv.getSchema(
  importReportSchemaId,
) as ValidateFunction<ImportReport>;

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

    return `instancePath=${instancePath} schemaPath=${error.schemaPath} ${error.message ?? "validation error"}${params}`;
  });
}

/**
 * Validate an import report against the canonical Phase 1 + Phase 2 schema family.
 */
export function validateImportReport(input: unknown): ValidationResult {
  const valid = validateImportReportSchema(input);

  return {
    valid,
    errors: valid ? [] : toErrorMessages(validateImportReportSchema.errors),
  };
}
