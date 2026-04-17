import type { CapabilityPackage } from "../../src/domain/contracts/capability-package.js";
import { validateCapabilityPackage } from "../../src/domain/contracts/validators/validate-capability-package.js";

const validCapabilityPackage: CapabilityPackage = {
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
  dependencies: [
    {
      id: "shared-rules",
      versionRange: "^1.0.0",
    },
  ],
  compatibility: {
    "codex-cli": "native",
    cursor: "translated",
    "claude-code": "degraded",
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
      {
        scope: "project",
        enabled: true,
        targets: {
          "codex-cli": true,
          cursor: false,
        },
        overrides: [
          {
            key: "targets.cursor",
            value: false,
            provenance: {
              sourceProvider: "user-decision",
              sourceRef: "project-config",
            },
          },
        ],
        provenance: {
          sourceProvider: "user-decision",
          sourceRef: "project-config",
        },
      },
    ],
  },
};

describe("validateCapabilityPackage", () => {
  it("accepts a valid capability package", () => {
    const result = validateCapabilityPackage(validCapabilityPackage);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects a capability package that misses required fields", () => {
    const invalidCapabilityPackage = {
      ...validCapabilityPackage,
    } as Partial<CapabilityPackage>;

    invalidCapabilityPackage.displayName = undefined;

    const result = validateCapabilityPackage(invalidCapabilityPackage);

    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("displayName");
  });

  it("accepts target filtering and global project scope layering", () => {
    const result = validateCapabilityPackage(validCapabilityPackage);

    expect(result.valid).toBe(true);
    expect(validCapabilityPackage.scope.precedence).toEqual([
      "global",
      "project",
    ]);
    expect(validCapabilityPackage.scope.targetFilter).toContain("cursor");
  });
});
