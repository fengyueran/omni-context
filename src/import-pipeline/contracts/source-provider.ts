import type { SourceSnapshot } from "../../domain/contracts/source-snapshot.js";

/**
 * Input accepted by any Phase 2 source provider before content recognition.
 *
 * `ref` preserves the user-supplied source reference, while `subpath` scopes
 * the snapshot without changing provider semantics.
 */
export interface SourceProviderInput {
  ref: string;
  subpath?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Shared ingest port for local and GitHub import flows.
 *
 * Implementations only load raw content into a `SourceSnapshot`; recognition
 * and canonical normalization happen in later pipeline stages.
 */
export interface SourceProvider {
  loadSnapshot(input: SourceProviderInput): Promise<SourceSnapshot>;
}
