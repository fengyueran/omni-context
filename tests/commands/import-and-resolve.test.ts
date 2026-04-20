import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { CapabilityPackage } from "../../src/domain/contracts/capability-package.js";
import type { ImportReport } from "../../src/domain/contracts/import-report.js";
import { formatImportReport } from "../../src/cli/format-import-report.js";
import { runImportGithubCommand } from "../../src/commands/import/github.js";
import { runImportLocalCommand } from "../../src/commands/import/local.js";

function createPackage(sourceProvider: "local" | "github"): CapabilityPackage {
  return {
    manifestVersion: 1,
    kind: "capability-package",
    id: `${sourceProvider}-package`,
    version: "1.0.0",
    displayName: `${sourceProvider} package`,
    description: `Imported from ${sourceProvider}.`,
    source: {
      provider: sourceProvider,
      ref: sourceProvider === "local" ? "/tmp/local-source" : "owner/repo#main",
    },
    artifacts: [],
    dependencies: [],
    compatibility: {
      "codex-cli": "native",
    },
    defaults: {
      enabled: true,
      scope: "global",
      targets: {
        "codex-cli": true,
      },
    },
    scope: {
      targetFilter: ["codex-cli"],
      precedence: ["global", "project"],
      layers: [
        {
          scope: "global",
          enabled: true,
          targets: {
            "codex-cli": true,
          },
          overrides: [],
          provenance: {
            sourceProvider,
            sourceRef:
              sourceProvider === "local"
                ? "/tmp/local-source"
                : "owner/repo#main",
          },
        },
      ],
    },
  };
}

function createReport(sourceProvider: "local" | "github"): ImportReport {
  return {
    reportVersion: 1,
    generatedAt: "2026-04-20T01:00:00.000Z",
    provenance: {
      reportId: `import-${sourceProvider}-report`,
      contractFamilyVersion: "phase-2",
      importer: `${sourceProvider}-importer`,
      sourceFingerprint:
        sourceProvider === "local"
          ? "sha256:local-fixture"
          : "1234567890abcdef1234567890abcdef12345678",
    },
    source: {
      snapshot: {
        provider: sourceProvider,
        ref:
          sourceProvider === "local" ? "/tmp/local-source" : "owner/repo#main",
        resolvedRef:
          sourceProvider === "local"
            ? "sha256:local-fixture"
            : "1234567890abcdef1234567890abcdef12345678",
        fetchedAt: "2026-04-20T01:00:00.000Z",
        metadata:
          sourceProvider === "github"
            ? {
                repository: "owner/repo",
              }
            : {},
        entries: [],
      },
      totalEntries: 4,
      fileEntries: 3,
      directoryEntries: 1,
      textEntries: 3,
      binaryEntries: 0,
    },
    recognition: {
      mapped: {
        count: 2,
        items: [],
      },
      partial: {
        count: 1,
        items: [],
      },
      unmapped: {
        count: 1,
        items: [],
      },
      skipped: {
        count: 1,
        items: [],
      },
    },
    schema: {
      valid: true,
      checkedPackages: 1,
      errors: [],
    },
    conflicts: {
      count: 0,
      items: [],
    },
    packages: [createPackage(sourceProvider)],
  };
}

describe("Phase 2 import commands", () => {
  it("runs import local and prints Source Recognition Schema Conflicts sections", async () => {
    const report = createReport("local");
    const result = await runImportLocalCommand(
      ["--path", "/tmp/local-source"],
      {
        importLocalCapabilityPackage: async () => report,
      },
    );

    expect(result.output).toContain("Source");
    expect(result.output).toContain("Recognition");
    expect(result.output).toContain("Schema");
    expect(result.output).toContain("Conflicts");
  });

  it("runs import github and prints resolvedRef plus recognition summary buckets", async () => {
    const report = createReport("github");
    const result = await runImportGithubCommand(
      ["--repo", "owner/repo", "--ref", "main"],
      {
        importGithubCapabilityPackage: async () => report,
      },
    );

    expect(result.output).toContain("resolvedRef=1234567890abcdef1234567890abcdef12345678");
    expect(result.output).toContain("mapped=2");
    expect(result.output).toContain("partial=1");
    expect(result.output).toContain("unmapped=1");
    expect(result.output).toContain("skipped=1");
  });

  it("writes the exact ImportReport JSON when output is provided", async () => {
    const report = createReport("local");
    const outputDirectory = await mkdtemp(join(tmpdir(), "omni-command-test-"));
    const outputPath = join(outputDirectory, "report.json");

    await runImportLocalCommand(["--path", "/tmp/local-source", "--output", outputPath], {
      importLocalCapabilityPackage: async () => report,
    });

    const persisted = JSON.parse(await readFile(outputPath, "utf8")) as ImportReport;

    expect(persisted).toEqual(report);
  });

  it("prints schema instancePath and schemaPath details when schema validation fails", () => {
    const report = createReport("local");

    report.schema = {
      valid: false,
      checkedPackages: 1,
      errors: [
        {
          packageId: "local-package",
          instancePath: "/artifacts/0/id",
          schemaPath: "#/properties/artifacts/items/required",
          message: "must have required property 'id'",
        },
      ],
    };

    const rendered = formatImportReport(report);

    expect(rendered).toContain("valid=false");
    expect(rendered).toContain("instancePath=/artifacts/0/id");
    expect(rendered).toContain(
      "schemaPath=#/properties/artifacts/items/required",
    );
  });
});
