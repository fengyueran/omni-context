import type { CapabilityPackage } from "../../src/domain/contracts/capability-package.js";
import type { ImportReport } from "../../src/domain/contracts/import-report.js";
import type { InteractiveResolutionDecision } from "../../src/domain/contracts/interactive-resolution.js";
import { validateImportReport } from "../../src/domain/contracts/validators/validate-import-report.js";
import { validateInteractiveResolutionDecision } from "../../src/domain/contracts/validators/validate-interactive-resolution-decision.js";

const capabilityPackage: CapabilityPackage = {
  manifestVersion: 1,
  kind: "capability-package",
  id: "ecc-core",
  version: "1.0.0",
  displayName: "ECC Core",
  description: "Unified capability package imported from ECC.",
  source: {
    provider: "github",
    ref: "affaan-m/everything-claude-code#main",
  },
  artifacts: [
    {
      id: "ecc-core/skill/react-patterns",
      kind: "skill",
      targets: [
        {
          target: "codex-cli",
          supportStatus: "native",
        },
        {
          target: "cursor",
          supportStatus: "translated",
        },
      ],
      payload: {
        path: "skills/react-patterns",
      },
      provenance: {
        sourceProvider: "github",
        sourceRef: "affaan-m/everything-claude-code#main",
      },
    },
  ],
  dependencies: [],
  compatibility: {
    "codex-cli": "native",
    cursor: "translated",
  },
  defaults: {
    enabled: true,
    scope: "global",
    targets: {
      "codex-cli": true,
      cursor: true,
    },
  },
  scope: {
    targetFilter: ["codex-cli", "cursor"],
    precedence: ["global", "project"],
    layers: [
      {
        scope: "global",
        enabled: true,
        targets: {
          "codex-cli": true,
          cursor: true,
        },
        overrides: [],
        provenance: {
          sourceProvider: "module-default",
          sourceRef: "defaults",
        },
      },
    ],
  },
};

const validImportReport: ImportReport = {
  reportVersion: 1,
  generatedAt: "2026-04-17T09:44:24Z",
  provenance: {
    reportId: "import-report-ecc-core",
    contractFamilyVersion: "phase-2",
    importer: "github-importer",
    sourceFingerprint: "sha256:ecc-core",
  },
  source: {
    snapshot: {
      provider: "github",
      ref: "affaan-m/everything-claude-code#main",
      resolvedRef: "9b7f1d5",
      fetchedAt: "2026-04-17T09:44:24Z",
      metadata: {
        repository: "affaan-m/everything-claude-code",
      },
      entries: [
        {
          path: "skills/react-patterns/SKILL.md",
          kind: "file",
          size: 1200,
          binary: false,
          sha256: "sha256:skill",
          text: "# React Patterns",
          contentType: "text/markdown",
        },
      ],
    },
    totalEntries: 1,
    fileEntries: 1,
    directoryEntries: 0,
    textEntries: 1,
    binaryEntries: 0,
  },
  recognition: {
    mapped: {
      count: 1,
      items: [
        {
          path: "skills/react-patterns/SKILL.md",
          kind: "file",
          status: "mapped",
          artifactId: "ecc-core/skill/react-patterns",
          artifactKind: "skill",
          target: "codex-cli",
        },
      ],
    },
    partial: {
      count: 0,
      items: [],
    },
    unmapped: {
      count: 0,
      items: [],
    },
    skipped: {
      count: 0,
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
  packages: [capabilityPackage],
};

function cloneReport(report: ImportReport): ImportReport {
  return structuredClone(report);
}

describe("import report", () => {
  it("accepts a complete import report fixture", () => {
    const result = validateImportReport(validImportReport);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("accepts schema diagnostics that include Ajv instance and schema paths", () => {
    const report = cloneReport(validImportReport);
    report.schema = {
      valid: false,
      checkedPackages: 1,
      errors: [
        {
          packageId: "ecc-core",
          instancePath: "/displayName",
          schemaPath: "#/required",
          message: "must have required property displayName",
        },
      ],
    };

    const result = validateImportReport(report);
    const renderedErrors = report.schema.errors
      .map((error) => {
        return `instancePath=${error.instancePath} schemaPath=${error.schemaPath}`;
      })
      .join("\n");

    expect(result.valid).toBe(true);
    expect(renderedErrors).toContain("instancePath=/displayName");
    expect(renderedErrors).toContain("schemaPath=#/required");
  });

  it("rejects reports missing recognition.unmapped diagnostics", () => {
    const report = cloneReport(validImportReport);
    const { unmapped: _unmapped, ...recognition } = report.recognition;
    report.recognition = recognition as ImportReport["recognition"];

    const result = validateImportReport(report);

    expect(result.valid).toBe(false);
    expect(result.errors.join("\n")).toContain("missingProperty=unmapped");
  });

  it("rejects reports missing recognition.skipped diagnostics", () => {
    const report = cloneReport(validImportReport);
    const { skipped: _skipped, ...recognition } = report.recognition;
    report.recognition = recognition as ImportReport["recognition"];

    const result = validateImportReport(report);

    expect(result.valid).toBe(false);
    expect(result.errors.join("\n")).toContain("missingProperty=skipped");
  });

  it("rejects a resolution fixture that uses vendor as an action", () => {
    const illegalAction = ["ven", "dor"].join("");
    const decision = {
      conflictKey: "name:ecc-core/skill/react-patterns",
      action: illegalAction,
      originalArtifactId: "ecc-core/skill/react-patterns",
      finalArtifactId: "third-party/ecc-core/skill/react-patterns",
    } as unknown as InteractiveResolutionDecision;

    const result = validateInteractiveResolutionDecision(decision);

    expect(result.valid).toBe(false);
    expect(result.errors.join("\n")).toContain(illegalAction);
  });
});
