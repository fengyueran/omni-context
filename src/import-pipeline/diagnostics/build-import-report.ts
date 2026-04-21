import type { CapabilityPackage } from "../../domain/contracts/capability-package.js";
import type { ImportConflict } from "../../domain/contracts/import-conflict.js";
import type {
  ImportDiagnostics,
  ImportSchemaError,
} from "../../domain/contracts/import-diagnostics.js";
import type { ImportReport } from "../../domain/contracts/import-report.js";
import type { SourceSnapshot } from "../../domain/contracts/source-snapshot.js";

export interface PackageSchemaValidationResult {
  packageId?: string;
  valid: boolean;
  errors: ImportSchemaError[];
}

export interface BuildImportReportInput {
  snapshot: SourceSnapshot;
  recognition: ImportDiagnostics["recognition"];
  packages: CapabilityPackage[];
  schemaValidationResults: PackageSchemaValidationResult[];
  conflicts?: ImportConflict[];
  generatedAt?: string;
  importer?: string;
}

function buildSourceDiagnostics(
  snapshot: SourceSnapshot,
): ImportDiagnostics["source"] {
  return {
    snapshot,
    totalEntries: snapshot.entries.length,
    fileEntries: snapshot.entries.filter((entry) => entry.kind === "file")
      .length,
    directoryEntries: snapshot.entries.filter((entry) => entry.kind === "dir")
      .length,
    textEntries: snapshot.entries.filter(
      (entry) => entry.kind === "file" && !entry.binary,
    ).length,
    binaryEntries: snapshot.entries.filter(
      (entry) => entry.kind === "file" && entry.binary,
    ).length,
  };
}

function buildSchemaDiagnostics(
  results: PackageSchemaValidationResult[],
): ImportDiagnostics["schema"] {
  return {
    valid: results.every((result) => result.valid),
    checkedPackages: results.length,
    errors: results.flatMap((result) =>
      result.errors.map((error) => ({
        ...error,
        ...(error.packageId || !result.packageId
          ? {}
          : { packageId: result.packageId }),
      })),
    ),
  };
}

/**
 * Assemble the final segmented import report from pipeline stage outputs.
 *
 * This is the only local import component that builds source, schema, and
 * conflict diagnostics. Recognition buckets are preserved without renaming so
 * downstream conflict resolution can reason about mapped, partial, unmapped,
 * and skipped facts separately.
 */
export function buildImportReport(input: BuildImportReportInput): ImportReport {
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const sourceDiagnostics = buildSourceDiagnostics(input.snapshot);
  const schemaDiagnostics = buildSchemaDiagnostics(
    input.schemaValidationResults,
  );
  const conflictDiagnostics: ImportDiagnostics["conflicts"] = {
    count: input.conflicts?.length ?? 0,
    items: input.conflicts ?? [],
  };
  // Diagnostic segment order: source: recognition: schema: conflicts:
  const reportSections = {
    source: sourceDiagnostics,
    recognition: input.recognition,
    schema: schemaDiagnostics,
    conflicts: conflictDiagnostics,
  };

  return {
    reportVersion: 1,
    generatedAt,
    provenance: {
      reportId: `import-${input.snapshot.provider}-${input.snapshot.resolvedRef.replace(":", "-")}`,
      contractFamilyVersion: "phase-2",
      importer: input.importer ?? `${input.snapshot.provider}-importer`,
      sourceFingerprint: input.snapshot.resolvedRef,
    },
    ...reportSections,
    packages: input.packages,
  };
}
