import {
  type EffectiveConfigEntry,
  resolveEffectiveEntries,
} from "../../src/domain/contracts/effective-config-view.js";

describe("resolveEffectiveEntries", () => {
  it("prefers project overrides over global defaults", () => {
    const entries: EffectiveConfigEntry[] = [
      {
        artifactId: "ecc-core/skill/react-patterns",
        target: "cursor",
        scope: "global",
        key: "targets.cursor",
        value: true,
        selectedSource: "module-default",
        overriddenBy: [],
        status: "translated",
        effective: false,
        origin: {
          sourceProvider: "module-default",
          sourceRef: "defaults",
        },
      },
      {
        artifactId: "ecc-core/skill/react-patterns",
        target: "cursor",
        scope: "project",
        key: "targets.cursor",
        value: false,
        selectedSource: "project-config",
        overriddenBy: [],
        status: "translated",
        effective: false,
        origin: {
          sourceProvider: "user-decision",
          sourceRef: "project-config",
        },
      },
    ];

    const [winner] = resolveEffectiveEntries(entries);

    expect(winner.scope).toBe("project");
    expect(winner.overriddenBy).toContain("module-default");
  });

  it("prefers explicit user decisions over module defaults in the same scope", () => {
    const entries: EffectiveConfigEntry[] = [
      {
        artifactId: "ecc-core/rule/shared",
        target: "codex-cli",
        scope: "project",
        key: "enabled",
        value: true,
        selectedSource: "module-default",
        overriddenBy: [],
        status: "native",
        effective: false,
        origin: {
          sourceProvider: "module-default",
          sourceRef: "defaults",
        },
      },
      {
        artifactId: "ecc-core/rule/shared",
        target: "codex-cli",
        scope: "project",
        key: "enabled",
        value: false,
        selectedSource: "user-decision",
        overriddenBy: [],
        status: "native",
        effective: false,
        origin: {
          sourceProvider: "user-decision",
          sourceRef: "manual-override",
        },
      },
    ];

    const [winner] = resolveEffectiveEntries(entries);

    expect(winner.selectedSource).toBe("user-decision");
    expect(winner.overriddenBy).toContain("module-default");
  });
});
