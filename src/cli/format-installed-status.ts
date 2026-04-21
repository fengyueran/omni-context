import type { InstalledModuleRow } from "../application/use-cases/list-installed-modules.js";
import type { LifecycleTransaction } from "../domain/contracts/index.js";

function formatTouchedPaths(paths: string[]): string {
  return paths.length === 0 ? "none" : paths.join(", ");
}

export function formatLifecycleTransaction(
  transaction: LifecycleTransaction,
): string {
  const lines = [
    `transactionId=${transaction.transactionId}`,
    `status=${transaction.status}`,
    `scope=${transaction.scope}`,
    `targets=${transaction.targets.join(",")}`,
    `touchedPaths=${formatTouchedPaths(transaction.touchedPaths)}`,
  ];

  for (const row of transaction.rows) {
    lines.push(
      [
        `action=${row.action}`,
        `target=${row.target}`,
        `scope=${row.scope}`,
        `path=${row.outputPath}`,
        `artifactId=${row.artifactId}`,
        `ownershipMode=${row.ownershipMode}`,
      ].join(" "),
    );
  }

  for (const diagnostic of transaction.diagnostics) {
    lines.push(
      [
        `diagnostic=${diagnostic.code}`,
        `severity=${diagnostic.severity}`,
        `message=${diagnostic.message}`,
        diagnostic.path ? `path=${diagnostic.path}` : undefined,
      ]
        .filter((value): value is string => typeof value === "string")
        .join(" "),
    );
  }

  return lines.join("\n");
}

export function formatInstalledModules(rows: InstalledModuleRow[]): string {
  const lines = ["Installed Modules"];

  if (rows.length === 0) {
    lines.push("none");
    return lines.join("\n");
  }

  for (const row of rows) {
    lines.push(
      [
        `module=${row.moduleId}`,
        `source=${row.sourceRef}`,
        `status=${row.status}`,
        `scope=${row.scope}`,
        `target=${row.targets.join(",")}`,
        `versionDigest=${row.versionDigest}`,
      ].join(" "),
    );
  }

  return lines.join("\n");
}
