import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { importLocalCapabilityPackage } from "../../src/application/use-cases/import-local-capability-package.js";
import type { CapabilityPackage } from "../../src/domain/contracts/capability-package.js";
import { buildImportReport } from "../../src/import-pipeline/diagnostics/build-import-report.js";
import { recognizeSourceSnapshot } from "../../src/import-pipeline/recognizers/recognize-source-snapshot.js";
import { loadLocalSourceSnapshot } from "../../src/import-pipeline/source-providers/local-source-provider.js";

const fixtureRoot = fileURLToPath(
  new URL("../fixtures/local-import/ecc-sample", import.meta.url),
);

async function createFixtureWithBinaryFile(): Promise<string> {
  const tempRoot = await mkdtemp(join(tmpdir(), "omni-local-import-"));
  await writeFile(
    join(tempRoot, "binary-addon.dat"),
    Buffer.from([0, 1, 2, 3]),
  );

  return tempRoot;
}

describe("local capability package import", () => {
  it("loads a local directory as a provider-local source snapshot", async () => {
    const snapshot = await loadLocalSourceSnapshot({ ref: fixtureRoot });

    expect(snapshot.provider).toBe("local");
    expect(snapshot.ref).toBe(fixtureRoot);
    expect(snapshot.resolvedRef).toMatch(/^sha256:/);
    expect(snapshot.fetchedAt).toEqual(expect.any(String));
    expect(snapshot.entries.some((entry) => entry.path === "AGENTS.md")).toBe(
      true,
    );
  });

  it("recognizes manifest entries before convention entries and preserves unmapped files", async () => {
    const snapshot = await loadLocalSourceSnapshot({ ref: fixtureRoot });
    const recognized = await recognizeSourceSnapshot(snapshot);

    expect(recognized.mapped.map((item) => item.path)).toEqual([
      "manifests/install-modules.json",
      "AGENTS.md",
      "skills/react-patterns/SKILL.md",
    ]);
    expect(recognized.unmapped.map((item) => item.path)).toContain(
      "unknown-notes.txt",
    );
  });

  it("keeps binary files in skipped diagnostics instead of mapped artifacts", async () => {
    const tempRoot = await createFixtureWithBinaryFile();

    try {
      const snapshot = await loadLocalSourceSnapshot({ ref: tempRoot });
      const recognized = await recognizeSourceSnapshot(snapshot);

      expect(recognized.skipped.map((item) => item.path)).toContain(
        "binary-addon.dat",
      );
      expect(recognized.mapped.map((item) => item.path)).not.toContain(
        "binary-addon.dat",
      );
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });

  it("returns a segmented import report with local packages and schema diagnostics", async () => {
    const report = await importLocalCapabilityPackage({ ref: fixtureRoot });
    const expectedLocalSource = { source: { snapshot: { provider: "local" } } };

    expect(report).toMatchObject({
      ...expectedLocalSource,
      recognition: {
        mapped: expect.any(Object),
        partial: expect.any(Object),
        unmapped: expect.any(Object),
        skipped: expect.any(Object),
      },
      schema: {
        valid: true,
      },
      conflicts: {
        count: 0,
      },
    });
    expect(report.packages.length).toBeGreaterThanOrEqual(1);
    expect(report.packages[0]?.source.provider).toBe("local");
  });

  it("keeps invalid package schema errors in the report", async () => {
    const snapshot = await loadLocalSourceSnapshot({ ref: fixtureRoot });
    const recognized = await recognizeSourceSnapshot(snapshot);
    const invalidPackage = {
      manifestVersion: 1,
      kind: "capability-package",
      id: "invalid-local-package",
    } as unknown as CapabilityPackage;

    const report = buildImportReport({
      snapshot,
      recognition: {
        mapped: { count: recognized.mapped.length, items: recognized.mapped },
        partial: {
          count: recognized.partial.length,
          items: recognized.partial,
        },
        unmapped: {
          count: recognized.unmapped.length,
          items: recognized.unmapped,
        },
        skipped: {
          count: recognized.skipped.length,
          items: recognized.skipped,
        },
      },
      packages: [invalidPackage],
      schemaValidationResults: [
        {
          packageId: "invalid-local-package",
          valid: false,
          errors: [
            {
              instancePath: "/displayName",
              schemaPath: "#/required",
              message: "must have required property displayName",
            },
          ],
        },
      ],
    });

    expect(report.schema.valid).toBe(false);
    expect(report.schema.errors).toEqual([
      {
        packageId: "invalid-local-package",
        instancePath: "/displayName",
        schemaPath: "#/required",
        message: "must have required property displayName",
      },
    ]);
  });
});
