import { OmniContextError } from "../errors/omni-context-error.js";

export interface ParsedGithubSourceRef {
  owner: string;
  repo: string;
  repository: string;
  ref: string;
  subpath?: string;
}

/**
 * Parse a GitHub source reference into repository, ref, and optional subpath.
 *
 * Accepted forms are strictly limited to:
 * - `owner/repo`
 * - `owner/repo#ref`
 * - `owner/repo#ref:subpath`
 *
 * When no ref is provided, the parser preserves the repository input and
 * defaults the returned `ref` to `HEAD`.
 */
export function parseGithubSourceRef(sourceRef: string): ParsedGithubSourceRef {
  const [repositoryPart, refPart] = sourceRef.split("#", 2);
  const repositorySegments = repositoryPart.split("/");

  if (repositorySegments.length !== 2) {
    throw new OmniContextError(
      `GitHub source ref must use owner/repo form: ${sourceRef}`,
    );
  }

  const [owner = "", repo = ""] = repositorySegments;

  if (!owner || !repo) {
    throw new OmniContextError(
      `GitHub source ref is missing owner or repo: ${sourceRef}`,
    );
  }

  if (!refPart) {
    return {
      owner,
      repo,
      repository: `${owner}/${repo}`,
      ref: "HEAD",
    };
  }

  const separatorIndex = refPart.indexOf(":");
  const ref = separatorIndex >= 0 ? refPart.slice(0, separatorIndex) : refPart;
  const subpath =
    separatorIndex >= 0 ? refPart.slice(separatorIndex + 1) : undefined;

  if (!ref) {
    throw new OmniContextError(
      `GitHub source ref is missing ref: ${sourceRef}`,
    );
  }

  return {
    owner,
    repo,
    repository: `${owner}/${repo}`,
    ref,
    ...(subpath ? { subpath } : {}),
  };
}
