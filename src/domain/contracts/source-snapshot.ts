/**
 * Supported source providers that can produce an import snapshot in Phase 2.
 */
export const sourceSnapshotProviders = ["local", "github"] as const;

/**
 * Canonical provider identifier attached to an imported source snapshot.
 */
export type SourceSnapshotProvider = (typeof sourceSnapshotProviders)[number];

/**
 * Snapshot entry kinds collected from a source provider walk.
 */
export const sourceSnapshotEntryKinds = ["file", "dir"] as const;

/**
 * Canonical entry kind stored in a source snapshot.
 */
export type SourceSnapshotEntryKind = (typeof sourceSnapshotEntryKinds)[number];

/**
 * Provider-specific metadata attached to a source snapshot for provenance.
 */
export type SourceSnapshotMetadata = Record<string, unknown>;

/**
 * Raw file system entry captured before recognition or normalization.
 */
export interface SourceSnapshotEntry {
  path: string;
  kind: SourceSnapshotEntryKind;
  size: number;
  binary: boolean;
  sha256?: string;
  text?: string;
  contentType?: string;
}

/**
 * Exact raw import snapshot emitted by local and GitHub source providers.
 */
export interface SourceSnapshot {
  provider: SourceSnapshotProvider;
  ref: string;
  resolvedRef: string;
  subpath?: string;
  fetchedAt: string;
  metadata: SourceSnapshotMetadata;
  entries: SourceSnapshotEntry[];
}
