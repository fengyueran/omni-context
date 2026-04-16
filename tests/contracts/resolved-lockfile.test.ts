import type { EffectiveConfigView } from "../../src/domain/contracts/effective-config-view.js";
import type { ResolutionDecision } from "../../src/domain/contracts/resolution-decision.js";
import {
  type ResolvedLockfile,
  serializeResolvedLockfile,
} from "../../src/domain/contracts/resolved-lockfile.js";
import { validateResolvedLockfile } from "../../src/domain/contracts/validators/validate-resolved-lockfile.js";

const supportOutcomes: ResolutionDecision[] = [
  {
    artifactId: "ecc-core/skill/react-patterns",
    target: "cursor",
    scopeChain: ["global", "project"],
    selectedSource: "project-config",
    overriddenBy: ["module-default"],
    status: "translated",
    risk: "warning",
  },
];

const effectiveConfig: EffectiveConfigView[] = [
  {
    generatedAt: "2026-04-16T01:24:00Z",
    target: "cursor",
    entries: [
      {
        artifactId: "ecc-core/skill/react-patterns",
        target: "cursor",
        scope: "project",
        key: "targets.cursor",
        value: false,
        selectedSource: "project-config",
        overriddenBy: ["module-default"],
        status: "translated",
        effective: true,
        origin: {
          sourceProvider: "user-decision",
          sourceRef: "project-config",
        },
      },
    ],
  },
];

const resolvedLockfileFixture: ResolvedLockfile = {
  schemaVersion: 1,
  generatedAt: "2026-04-16T01:24:00Z",
  manifestDigest: "sha256:manifest",
  resolverVersion: "0.1.0",
  resolvedGraph: [
    {
      id: "ecc-core/skill/react-patterns",
      kind: "skill",
      targets: [
        {
          target: "cursor",
          supportStatus: "translated",
          failurePolicy: "warn",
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
  effectiveConfig,
  supportOutcomes,
  ownershipClaims: [
    {
      path: ".cursor/rules/react-patterns.mdc",
      owner: "omni-context",
      mode: "generated-artifact",
      deleteOnUninstall: true,
    },
  ],
};

describe("resolved lockfile", () => {
  it("produces the same snapshot for the same input", () => {
    const firstSnapshot = serializeResolvedLockfile(resolvedLockfileFixture);
    const secondSnapshot = serializeResolvedLockfile(resolvedLockfileFixture);

    expect(firstSnapshot).toBe(secondSnapshot);
    expect(firstSnapshot).toContain("schemaVersion");
  });

  it("validates a resolved lockfile fixture", () => {
    const result = validateResolvedLockfile(resolvedLockfileFixture);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });
});
