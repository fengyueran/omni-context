import type { CapabilityPackage } from "../../domain/contracts/capability-package.js";
import type { ImportDiagnostics } from "../../domain/contracts/import-diagnostics.js";
import type { RecognizedArtifactSet } from "./source-recognizer.js";

/**
 * Canonical package output produced by the Phase 2 normalize stage.
 *
 * Source, schema, and conflict diagnostics are assembled later by the import
 * report builder so normalizers stay focused on canonical package conversion.
 */
export interface SourceNormalizerOutput {
  packages: CapabilityPackage[];
  recognition: ImportDiagnostics["recognition"];
}

/**
 * Shared normalize port for local and GitHub recognition output.
 */
export interface SourceNormalizer {
  normalize(input: RecognizedArtifactSet): Promise<SourceNormalizerOutput>;
}
