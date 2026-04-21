import type { LifecycleTransaction } from "../../src/domain/contracts/lifecycle-transaction.js";
import {
  lifecycleTransactionActions,
  lifecycleTransactionStatuses,
} from "../../src/domain/contracts/lifecycle-transaction.js";
import { validateLifecycleTransaction } from "../../src/domain/contracts/validators/validate-lifecycle-transaction.js";

const lifecycleTransactionFixture: LifecycleTransaction = {
  schemaVersion: 1,
  transactionId: "txn-preview-0001",
  createdAt: "2026-04-21T08:30:00Z",
  planningDigest: "sha256:planning-phase-4",
  scope: "project",
  targets: ["codex-cli", "cursor"],
  rows: [
    {
      artifactId: "ecc-core/instruction/project-guide",
      target: "codex-cli",
      scope: "project",
      action: "keep",
      outputPath: "AGENTS.md",
      artifactType: "instruction-file",
      ownershipMode: "user-owned-overlay",
      deleteOnUninstall: false,
      reasonCode: "native-artifact-passthrough",
      reason: "The source artifact remains native for Codex CLI.",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/instruction/project-guide"],
    },
    {
      artifactId: "ecc-core/mcp/context7",
      target: "cursor",
      scope: "project",
      action: "create",
      outputPath: ".cursor/mcp.json",
      artifactType: "cursor-mcp-config",
      ownershipMode: "generated-artifact",
      deleteOnUninstall: true,
      reasonCode: "mcp-entry-rendered-into-json",
      reason: "The MCP entry is rendered into Cursor JSON config.",
      selectedSource: "github:ecc-core",
      inputArtifacts: ["ecc-core/mcp/context7"],
    },
  ],
  touchedPaths: [".cursor/mcp.json"],
  backupPointers: [
    {
      path: ".cursor/mcp.json",
      snapshotPath: ".omni-context/backups/txn-preview-0001/cursor-mcp.json",
    },
  ],
  status: "preview",
  diagnostics: [
    {
      severity: "info",
      code: "preview-ready",
      message: "The preview is ready for review.",
    },
  ],
};

describe("lifecycle transaction", () => {
  it("exposes deterministic actions and status enums", () => {
    expect(lifecycleTransactionActions).toEqual([
      "create",
      "update",
      "delete",
      "keep",
    ]);
    expect(lifecycleTransactionStatuses).toContain("preview");
    expect(lifecycleTransactionFixture.backupPointers[0]?.snapshotPath).toContain(
      "backups",
    );
  });

  it("validates a lifecycle transaction fixture", () => {
    const result = validateLifecycleTransaction(lifecycleTransactionFixture);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects missing ownershipMode, invalid action, empty outputPath, and empty transactionId", () => {
    const invalidTransaction = {
      ...lifecycleTransactionFixture,
      transactionId: "",
      rows: [
        {
          ...lifecycleTransactionFixture.rows[0],
          ownershipMode: undefined,
        },
        {
          ...lifecycleTransactionFixture.rows[1],
          action: "rewrite",
          outputPath: "",
        },
      ],
    };

    const result = validateLifecycleTransaction(invalidTransaction);

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("transactionId"),
        expect.stringContaining("ownershipMode"),
        expect.stringContaining("action"),
        expect.stringContaining("outputPath"),
      ]),
    );
  });
});
