import type { CapabilityPackage } from "./capability-package.js";
import type { ImportDiagnostics } from "./import-diagnostics.js";

/**
 * Provenance metadata carried with an import report for downstream resolution.
 */
export interface ImportReportProvenance {
  reportId: string;
  contractFamilyVersion: string;
  importer: string;
  sourceFingerprint: string;
}

/**
 * Canonical Phase 2 handoff shared by importers and the resolution engine.
 */
export interface ImportReport {
  reportVersion: 1;
  generatedAt: string;
  provenance: ImportReportProvenance;
  source: ImportDiagnostics["source"];
  recognition: ImportDiagnostics["recognition"];
  schema: ImportDiagnostics["schema"];
  conflicts: ImportDiagnostics["conflicts"];
  packages: CapabilityPackage[];
}
