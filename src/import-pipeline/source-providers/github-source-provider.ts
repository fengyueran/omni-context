import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { SourceSnapshot } from "../../domain/contracts/source-snapshot.js";
import {
  type ExtractTarballInput,
  extractTarball,
} from "../../shared/archive/extract-tarball.js";
import { OmniContextError } from "../../shared/errors/omni-context-error.js";
import { parseGithubSourceRef } from "../../shared/github/parse-github-source-ref.js";
import { loadLocalSourceSnapshot } from "./local-source-provider.js";

interface GithubRepositoryResponse {
  default_branch?: string;
}

interface GithubCommitResponse {
  sha?: string;
  tarball_url?: string;
}

export interface GithubSourceInput {
  repo: string;
  ref?: string;
  subpath?: string;
  metadata?: Record<string, unknown>;
}

export interface GithubSourceProviderDependencies {
  fetchImpl?: typeof fetch;
  extractTarballImpl?: (input: ExtractTarballInput) => Promise<string>;
  tempDirectoryRoot?: string;
}

function createGithubHeaders(): HeadersInit {
  const token = process.env.GITHUB_TOKEN;

  return {
    accept: "application/vnd.github+json",
    "user-agent": "omni-context",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
}

async function readJsonResponse<T>(
  fetchImpl: typeof fetch,
  url: string,
): Promise<T> {
  const response = await fetchImpl(url, {
    headers: createGithubHeaders(),
  });

  if (!response.ok) {
    throw new OmniContextError(
      `GitHub request failed for ${url}: ${response.status} ${response.statusText}`,
    );
  }

  return (await response.json()) as T;
}

async function downloadTarball(
  fetchImpl: typeof fetch,
  url: string,
  tarballPath: string,
): Promise<void> {
  const response = await fetchImpl(url, {
    headers: createGithubHeaders(),
  });

  if (!response.ok) {
    throw new OmniContextError(
      `GitHub tarball download failed for ${url}: ${response.status} ${response.statusText}`,
    );
  }

  const tarballBuffer = Buffer.from(await response.arrayBuffer());
  await writeFile(tarballPath, tarballBuffer);
}

async function resolveGithubRef(
  parsedRef: ReturnType<typeof parseGithubSourceRef>,
  requestedRef: string,
  fetchImpl: typeof fetch,
): Promise<{ commit: GithubCommitResponse; resolvedRef: string }> {
  const effectiveRef =
    requestedRef === "HEAD"
      ? (
          await readJsonResponse<GithubRepositoryResponse>(
            fetchImpl,
            `https://api.github.com/repos/${parsedRef.repository}`,
          )
        ).default_branch
      : requestedRef;

  if (!effectiveRef) {
    throw new OmniContextError(
      `GitHub repository is missing a default branch: ${parsedRef.repository}`,
    );
  }

  const commit = await readJsonResponse<GithubCommitResponse>(
    fetchImpl,
    `https://api.github.com/repos/${parsedRef.repository}/commits/${effectiveRef}`,
  );

  if (!commit.sha || !/^[a-f0-9]{40}$/i.test(commit.sha)) {
    throw new OmniContextError(
      `GitHub commit response did not include a 40-character sha for ${parsedRef.repository}@${effectiveRef}`,
    );
  }

  return {
    commit,
    resolvedRef: commit.sha,
  };
}

/**
 * Load a GitHub repository archive into a raw Phase 2 source snapshot.
 *
 * The provider resolves the requested ref to a commit SHA, downloads the
 * pinned tarball for that commit, extracts the archive locally, and then reuses
 * the local snapshot walker so GitHub imports emit the same snapshot shape as
 * local imports. The user-facing ref is preserved while `resolvedRef` stores
 * the pinned commit SHA used to fetch the archive.
 */
export async function loadGithubSourceSnapshot(
  input: GithubSourceInput,
  dependencies: GithubSourceProviderDependencies = {},
): Promise<SourceSnapshot> {
  const fetchImpl = dependencies.fetchImpl ?? fetch;
  const extractTarballImpl = dependencies.extractTarballImpl ?? extractTarball;
  const parsedInput = parseGithubSourceRef(input.repo);
  const requestedRef = input.ref ?? parsedInput.ref;
  const requestedSubpath = input.subpath ?? parsedInput.subpath;
  const { commit, resolvedRef } = await resolveGithubRef(
    parsedInput,
    requestedRef,
    fetchImpl,
  );
  const tarballUrl =
    commit.tarball_url ??
    `https://api.github.com/repos/${parsedInput.repository}/tarball/${resolvedRef}`;
  const tempRoot = await mkdtemp(
    join(dependencies.tempDirectoryRoot ?? tmpdir(), "omni-github-source-"),
  );

  try {
    const tarballPath = join(tempRoot, "source.tar");
    const extractRoot = join(tempRoot, "extracted");

    await downloadTarball(fetchImpl, tarballUrl, tarballPath);

    const extractedDirectory = await extractTarballImpl({
      tarballPath,
      destinationDirectory: extractRoot,
    });
    const localSnapshot = await loadLocalSourceSnapshot({
      ref: extractedDirectory,
      ...(requestedSubpath ? { subpath: requestedSubpath } : {}),
    });

    return {
      ...localSnapshot,
      provider: "github",
      ref: requestedRef,
      resolvedRef,
      ...(requestedSubpath ? { subpath: requestedSubpath } : {}),
      metadata: {
        repository: parsedInput.repository,
        owner: parsedInput.owner,
        repo: parsedInput.repo,
        tarballUrl,
        ...(input.metadata ?? {}),
      },
    };
  } catch (error) {
    if (error instanceof OmniContextError) {
      throw error;
    }

    throw new OmniContextError(
      `Failed to load GitHub source snapshot for ${parsedInput.repository}@${requestedRef}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

/**
 * Source provider entrypoint for GitHub archive imports.
 */
export const githubSourceProvider = {
  loadSnapshot: loadGithubSourceSnapshot,
};
