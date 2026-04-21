import type {
  ArtifactKind,
  TargetId,
} from "../../domain/contracts/artifact-node.js";
import type {
  SourceSnapshot,
  SourceSnapshotEntryKind,
} from "../../domain/contracts/source-snapshot.js";

/**
 * Explicit recognition bucket names used by every Phase 2 importer.
 */
export type RecognizedArtifactBucketName =
  | "mapped"
  | "partial"
  | "unmapped"
  | "skipped";

/**
 * Per-entry recognition status emitted before canonical normalization.
 */
export type RecognizedArtifactStatus = RecognizedArtifactBucketName;

/**
 * Source entry recognized by a Phase 2 recognizer.
 *
 * `status` is constrained to the four shared recognition buckets so local and
 * GitHub import reports cannot drift in diagnostic vocabulary.
 */
export interface RecognizedArtifactItem<
  Status extends RecognizedArtifactStatus = RecognizedArtifactStatus,
> {
  path: string;
  kind: SourceSnapshotEntryKind;
  status: Status;
  artifactId?: string;
  artifactKind?: ArtifactKind;
  target?: TargetId;
  reason?: string;
  details?: Record<string, unknown>;
}

/**
 * Segmented recognition output shared by all source recognizers.
 *
 * Keeping `mapped`, `partial`, `unmapped`, and `skipped` as top-level
 * collections lets downstream diagnostics preserve the exact importer result.
 */
export interface RecognizedArtifactSet {
  mapped: RecognizedArtifactItem<"mapped">[];
  partial: RecognizedArtifactItem<"partial">[];
  unmapped: RecognizedArtifactItem<"unmapped">[];
  skipped: RecognizedArtifactItem<"skipped">[];
}

/**
 * Shared recognition port for converting a raw snapshot into artifact facts.
 */
export interface SourceRecognizer {
  recognize(snapshot: SourceSnapshot): Promise<RecognizedArtifactSet>;
}
