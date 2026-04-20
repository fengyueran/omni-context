import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { importGithubCapabilityPackage } from "../../src/application/use-cases/import-github-capability-package.js";
import {
  loadGithubSourceSnapshot,
  type GithubSourceProviderDependencies,
} from "../../src/import-pipeline/source-providers/github-source-provider.js";
import { parseGithubSourceRef } from "../../src/shared/github/parse-github-source-ref.js";

const fixtureDirectory = fileURLToPath(
  new URL("../fixtures/github/everything-claude-code-api/", import.meta.url),
);

interface ArchiveTreeFixture {
  rootDirectory: string;
  entries: Array<{
    path: string;
    kind: "file";
    text: string;
  }>;
}

async function readJsonFixture<T>(fileName: string): Promise<T> {
  const filePath = join(fixtureDirectory, fileName);
  const fileContents = await import("node:fs/promises").then(({ readFile }) =>
    readFile(filePath, "utf8"),
  );

  return JSON.parse(fileContents) as T;
}

function createFetchResponse(
  body: string | Uint8Array,
  init: { status?: number; headers?: HeadersInit } = {},
): Response {
  const responseBody =
    typeof body === "string"
      ? body
      : Buffer.from(body);

  return new Response(responseBody, {
    status: init.status ?? 200,
    headers: init.headers,
  });
}

async function createGithubProviderDependencies(): Promise<{
  dependencies: GithubSourceProviderDependencies;
  requestedUrls: string[];
  extractedTarballs: string[];
}> {
  const repoFixture = await readJsonFixture<Record<string, unknown>>("repo.json");
  const commitFixture =
    await readJsonFixture<Record<string, unknown>>("commit.json");
  const archiveTreeFixture =
    await readJsonFixture<ArchiveTreeFixture>("archive-tree.json");
  const requestedUrls: string[] = [];
  const extractedTarballs: string[] = [];

  const fetchImpl: typeof fetch = async (input) => {
    const requestUrl = typeof input === "string" ? input : input.toString();
    requestedUrls.push(requestUrl);

    if (requestUrl.endsWith("/repos/affaan-m/everything-claude-code")) {
      return createFetchResponse(JSON.stringify(repoFixture));
    }

    if (
      requestUrl.endsWith("/repos/affaan-m/everything-claude-code/commits/main")
    ) {
      return createFetchResponse(JSON.stringify(commitFixture));
    }

    if (requestUrl.includes("/tarball/")) {
      return createFetchResponse(new Uint8Array([1, 2, 3, 4]), {
        headers: {
          "content-type": "application/x-tar",
        },
      });
    }

    throw new Error(`Unexpected GitHub request: ${requestUrl}`);
  };

  const extractTarballImpl: GithubSourceProviderDependencies["extractTarballImpl"] =
    async ({ destinationDirectory, tarballPath }) => {
      extractedTarballs.push(tarballPath);
      const extractedRoot = join(
        destinationDirectory,
        archiveTreeFixture.rootDirectory,
      );

      for (const entry of archiveTreeFixture.entries) {
        const absolutePath = join(extractedRoot, entry.path);
        await mkdir(dirname(absolutePath), { recursive: true });
        await writeFile(absolutePath, entry.text);
      }

      return extractedRoot;
    };

  return {
    dependencies: {
      fetchImpl,
      extractTarballImpl,
    },
    requestedUrls,
    extractedTarballs,
  };
}

describe("github capability package import", () => {
  it("parses owner/repo variants into owner repo ref and optional subpath", () => {
    expect(parseGithubSourceRef("affaan-m/everything-claude-code")).toEqual({
      owner: "affaan-m",
      repo: "everything-claude-code",
      repository: "affaan-m/everything-claude-code",
      ref: "HEAD",
    });

    expect(
      parseGithubSourceRef("affaan-m/everything-claude-code#main"),
    ).toEqual({
      owner: "affaan-m",
      repo: "everything-claude-code",
      repository: "affaan-m/everything-claude-code",
      ref: "main",
    });

    expect(
      parseGithubSourceRef(
        "affaan-m/everything-claude-code#main:skills/react-patterns",
      ),
    ).toEqual({
      owner: "affaan-m",
      repo: "everything-claude-code",
      repository: "affaan-m/everything-claude-code",
      ref: "main",
      subpath: "skills/react-patterns",
    });
  });

  it("loads a github snapshot with provider provenance and a pinned commit sha", async () => {
    const { dependencies } = await createGithubProviderDependencies();
    const snapshot = await loadGithubSourceSnapshot(
      {
        repo: "affaan-m/everything-claude-code",
        ref: "main",
      },
      dependencies,
    );

    expect(snapshot.provider).toBe("github");
    expect(snapshot.ref).toBe("main");
    expect(snapshot.resolvedRef).toMatch(/^[a-f0-9]{40}$/);
    expect(snapshot.metadata).toMatchObject({
      repository: "affaan-m/everything-claude-code",
    });
    expect(snapshot.entries.some((entry) => entry.path === "AGENTS.md")).toBe(
      true,
    );
  });

  it("downloads and extracts an archive snapshot instead of traversing contents api", async () => {
    const { dependencies, requestedUrls, extractedTarballs } =
      await createGithubProviderDependencies();

    await loadGithubSourceSnapshot(
      {
        repo: "affaan-m/everything-claude-code",
      },
      dependencies,
    );

    expect(requestedUrls).toContain(
      "https://api.github.com/repos/affaan-m/everything-claude-code",
    );
    expect(requestedUrls).toContain(
      "https://api.github.com/repos/affaan-m/everything-claude-code/commits/main",
    );
    expect(requestedUrls.some((url) => url.includes("/tarball/"))).toBe(true);
    expect(requestedUrls.some((url) => url.includes("/contents/"))).toBe(false);
    expect(extractedTarballs).toHaveLength(1);
  });

  it("returns an import report with at least one normalized package from the ecc-shaped github fixture", async () => {
    const { dependencies } = await createGithubProviderDependencies();
    const report = await importGithubCapabilityPackage(
      {
        repo: "affaan-m/everything-claude-code",
        ref: "main",
      },
      dependencies,
    );

    expect(report.source.snapshot.provider).toBe("github");
    expect(report.packages.length).toBeGreaterThanOrEqual(1);
    expect(report.packages[0]?.source.provider).toBe("github");
    expect(
      report.packages[0]?.artifacts.some(
        (artifact) => artifact.payload.path === "skills/react-patterns/SKILL.md",
      ),
    ).toBe(true);
  });

  it("preserves the user-facing ref while pinning the resolved commit sha", async () => {
    const { dependencies } = await createGithubProviderDependencies();
    const report = await importGithubCapabilityPackage(
      {
        repo: "affaan-m/everything-claude-code",
        ref: "main",
      },
      dependencies,
    );

    expect(report.source.snapshot.ref).toBe("main");
    expect(report.source.snapshot.resolvedRef).toBe(
      "1234567890abcdef1234567890abcdef12345678",
    );
  });

  it("surfaces mapped unmapped and skipped recognition facts from the sample archive", async () => {
    const { dependencies } = await createGithubProviderDependencies();
    const report = await importGithubCapabilityPackage(
      {
        repo: "affaan-m/everything-claude-code",
        ref: "main",
      },
      dependencies,
    );

    expect(report.recognition.mapped.count).toBeGreaterThan(0);
    expect(report.recognition.mapped.items.map((item) => item.path)).toContain(
      "manifests/install-modules.json",
    );
    expect(
      report.recognition.unmapped.items.map((item) => item.path),
    ).toContain("unknown-notes.txt");
    expect(report.recognition.skipped.count).toBeGreaterThan(0);
  });
});
