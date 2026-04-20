import type { ImportConflict } from "../domain/contracts/import-conflict.js";
import type { ImportReport } from "../domain/contracts/import-report.js";

function formatConflict(conflict: ImportConflict): string {
  const candidates = conflict.candidates
    .map((candidate) => `${candidate.artifactId}@${candidate.source}`)
    .join(", ");

  return [
    `- ${conflict.conflictKey}`,
    `type=${conflict.type}`,
    `severity=${conflict.severity}`,
    `recommendedAction=${conflict.recommendedAction ?? "none"}`,
    `message=${conflict.message}`,
    `candidates=${candidates}`,
  ].join(" ");
}

/**
 * Render the Phase 2 import report as a stable plain-text diagnostics block.
 */
export function formatImportReport(report: ImportReport): string {
  const headers = ["Source", "Recognition", "Schema", "Conflicts"] as const;
  const lines: string[] = [];

  lines.push(headers[0]);
  lines.push(`provider=${report.source.snapshot.provider}`);
  lines.push(`ref=${report.source.snapshot.ref}`);
  lines.push(`resolvedRef=${report.source.snapshot.resolvedRef}`);
  lines.push(`totalEntries=${report.source.totalEntries}`);
  lines.push(`fileEntries=${report.source.fileEntries}`);
  lines.push(`directoryEntries=${report.source.directoryEntries}`);
  lines.push(`textEntries=${report.source.textEntries}`);
  lines.push(`binaryEntries=${report.source.binaryEntries}`);
  lines.push("");

  lines.push(headers[1]);
  lines.push(`mapped=${report.recognition.mapped.count}`);
  lines.push(`partial=${report.recognition.partial.count}`);
  lines.push(`unmapped=${report.recognition.unmapped.count}`);
  lines.push(`skipped=${report.recognition.skipped.count}`);
  lines.push("");

  lines.push(headers[2]);
  lines.push(`valid=${report.schema.valid}`);
  lines.push(`checkedPackages=${report.schema.checkedPackages}`);

  if (report.schema.errors.length === 0) {
    lines.push("errors=none");
  } else {
    for (const error of report.schema.errors) {
      lines.push(
        [
          `packageId=${error.packageId ?? "unknown"}`,
          `instancePath=${error.instancePath}`,
          `schemaPath=${error.schemaPath}`,
          `message=${error.message}`,
        ].join(" "),
      );
    }
  }

  lines.push("");
  lines.push(headers[3]);
  lines.push(`count=${report.conflicts.count}`);

  if (report.conflicts.items.length === 0) {
    lines.push("items=none");
  } else {
    for (const conflict of report.conflicts.items) {
      lines.push(formatConflict(conflict));
    }
  }

  return lines.join("\n");
}
