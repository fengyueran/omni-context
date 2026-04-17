import { createHash } from "node:crypto";
import { lstat, readFile, readdir, stat } from "node:fs/promises";
import { extname, join, relative, resolve, sep } from "node:path";

import type {
  SourceSnapshot,
  SourceSnapshotEntry,
} from "../../domain/contracts/source-snapshot.js";
import { OmniContextError } from "../../shared/errors/index.js";
import type {
  SourceProvider,
  SourceProviderInput,
} from "../contracts/source-provider.js";

const textExtensions = new Set([
  ".json",
  ".md",
  ".toml",
  ".txt",
  ".yaml",
  ".yml",
]);

function toSnapshotPath(root: string, absolutePath: string): string {
  return relative(root, absolutePath).split(sep).join("/");
}

function ensureSubpathInsideRoot(root: string, candidate: string): void {
  const relativePath = relative(root, candidate);

  if (relativePath === "") {
    return;
  }

  if (relativePath.startsWith("..") || relativePath.startsWith(sep)) {
    throw new OmniContextError(
      `Local source subpath escapes source root: ${candidate}`,
    );
  }
}

function isBinaryBuffer(buffer: Buffer): boolean {
  if (buffer.includes(0)) {
    return true;
  }

  const decoded = buffer.toString("utf8");
  return !Buffer.from(decoded, "utf8").equals(buffer);
}

function contentTypeForPath(path: string): string | undefined {
  const extension = extname(path).toLowerCase();

  if (extension === ".md") {
    return "text/markdown";
  }

  if (extension === ".json") {
    return "application/json";
  }

  if (extension === ".toml") {
    return "application/toml";
  }

  if (textExtensions.has(extension)) {
    return "text/plain";
  }

  return undefined;
}

function digestBuffer(buffer: Buffer): string {
  return `sha256:${createHash("sha256").update(buffer).digest("hex")}`;
}

function digestEntries(entries: SourceSnapshotEntry[]): string {
  const digest = createHash("sha256");

  for (const entry of entries) {
    digest.update(entry.path);
    digest.update("\0");
    digest.update(entry.kind);
    digest.update("\0");
    digest.update(String(entry.size));
    digest.update("\0");
    digest.update(entry.sha256 ?? "");
    digest.update("\0");
  }

  return digestBuffer(digest.digest());
}

async function walkDirectory(
  root: string,
  currentPath: string,
): Promise<SourceSnapshotEntry[]> {
  const directoryEntries = await readdir(currentPath, { withFileTypes: true });
  const snapshotEntries: SourceSnapshotEntry[] = [];

  for (const directoryEntry of directoryEntries.toSorted((left, right) =>
    left.name.localeCompare(right.name),
  )) {
    const absolutePath = join(currentPath, directoryEntry.name);
    const path = toSnapshotPath(root, absolutePath);
    const entryStats = await stat(absolutePath);

    if (directoryEntry.isDirectory()) {
      snapshotEntries.push({
        path,
        kind: "dir",
        size: entryStats.size,
        binary: false,
      });
      snapshotEntries.push(...(await walkDirectory(root, absolutePath)));
      continue;
    }

    if (!directoryEntry.isFile()) {
      continue;
    }

    const fileBuffer = await readFile(absolutePath);
    const binary = isBinaryBuffer(fileBuffer);
    const sha256 = digestBuffer(fileBuffer);

    snapshotEntries.push({
      path,
      kind: "file",
      size: entryStats.size,
      binary,
      sha256,
      ...(binary ? {} : { text: fileBuffer.toString("utf8") }),
      ...(contentTypeForPath(path)
        ? { contentType: contentTypeForPath(path) }
        : {}),
    });
  }

  return snapshotEntries;
}

/**
 * Load a local directory into a raw Phase 2 source snapshot.
 *
 * The provider performs only ingest work: it walks the requested directory,
 * records file metadata and text content when safe, and computes a stable
 * content digest as `resolvedRef`. Recognition and canonical normalization are
 * intentionally left to later pipeline stages.
 */
export async function loadLocalSourceSnapshot(
  input: SourceProviderInput,
): Promise<SourceSnapshot> {
  const root = resolve(input.ref);
  const snapshotRoot = input.subpath ? resolve(root, input.subpath) : root;

  ensureSubpathInsideRoot(root, snapshotRoot);

  try {
    const rootStats = await lstat(snapshotRoot);

    if (!rootStats.isDirectory()) {
      throw new OmniContextError(
        `Local source is not a directory: ${snapshotRoot}`,
      );
    }

    const entries = await walkDirectory(snapshotRoot, snapshotRoot);

    return {
      provider: "local",
      ref: input.ref,
      resolvedRef: digestEntries(entries),
      ...(input.subpath ? { subpath: input.subpath } : {}),
      fetchedAt: new Date().toISOString(),
      metadata: {
        root,
        snapshotRoot,
        ...(input.metadata ?? {}),
      },
      entries,
    };
  } catch (error) {
    if (error instanceof OmniContextError) {
      throw error;
    }

    throw new OmniContextError(
      `Failed to load local source snapshot from ${snapshotRoot}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Source provider object for local directory imports.
 */
export const localSourceProvider: SourceProvider = {
  loadSnapshot: loadLocalSourceSnapshot,
};
