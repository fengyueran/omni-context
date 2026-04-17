import type { ArtifactKind, TargetId } from "./artifact-node.js";
import type { ResolutionRisk } from "./resolution-decision.js";
import type {
  SourceSnapshot,
  SourceSnapshotEntryKind,
} from "./source-snapshot.js";

/**
 * Recognition status emitted for each source entry before normalization.
 */
export type ImportRecognitionStatus =
  | "mapped"
  | "partial"
  | "unmapped"
  | "skipped";

/**
 * Source-level counts and snapshot provenance captured during import.
 */
export interface ImportSourceDiagnostics {
  snapshot: SourceSnapshot;
  totalEntries: number;
  fileEntries: number;
  directoryEntries: number;
  textEntries: number;
  binaryEntries: number;
}

/**
 * Recognition fact for a single source entry kept in the segmented report.
 */
export interface ImportRecognitionItem {
  path: string;
  kind: SourceSnapshotEntryKind;
  status: ImportRecognitionStatus;
  artifactId?: string;
  artifactKind?: ArtifactKind;
  target?: TargetId;
  reason?: string;
  details?: Record<string, unknown>;
}

/**
 * Counted recognition bucket that mirrors the later RecognizedArtifactSet shape.
 */
export interface ImportRecognitionBucket {
  count: number;
  items: ImportRecognitionItem[];
}

/**
 * Recognition diagnostics preserve mapped, partial, unmapped, and skipped explicitly.
 */
export interface ImportRecognitionDiagnostics { mapped: ImportRecognitionBucket; partial: ImportRecognitionBucket; unmapped: ImportRecognitionBucket; skipped: ImportRecognitionBucket; }

/**
 * Schema validation error surfaced during import instead of install time.
 */
export interface ImportSchemaError {
  packageId?: string;
  instancePath: string;
  schemaPath: string;
  message: string;
}

/**
 * Schema validation segment for imported canonical packages.
 */
export interface ImportSchemaDiagnostics {
  valid: boolean;
  checkedPackages: number;
  errors: ImportSchemaError[];
}

/**
 * Pre-resolution conflict fact collected before the resolution engine runs.
 */
export interface ImportConflictSummary {
  conflictKey: string;
  type: string;
  severity: ResolutionRisk;
  message: string;
  artifactIds: string[];
  target?: TargetId;
  path?: string;
  recommendedAction?: "skip" | "rename" | "override";
  metadata?: Record<string, unknown>;
}

/**
 * Conflict diagnostics collected during import without applying user decisions.
 */
export interface ImportConflictDiagnostics {
  count: number;
  items: ImportConflictSummary[];
}

/**
 * Segmented diagnostics returned by every import operation.
 */
export interface ImportDiagnostics { source: ImportSourceDiagnostics; recognition: ImportRecognitionDiagnostics; schema: ImportSchemaDiagnostics; conflicts: ImportConflictDiagnostics; }
