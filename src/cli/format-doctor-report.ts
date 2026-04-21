import type { LifecycleDoctorReport } from "../application/use-cases/run-lifecycle-doctor.js";
import type { LifecycleDiagnostic } from "../domain/contracts/index.js";

function appendSection(
  lines: string[],
  label: string,
  diagnostics: LifecycleDiagnostic[],
): void {
  if (!Array.isArray(diagnostics)) {
    return;
  }

  lines.push(label);

  if (diagnostics.length === 0) {
    lines.push("none");
    return;
  }

  for (const diagnostic of diagnostics) {
    lines.push(
      [
        `code=${diagnostic.code}`,
        `severity=${diagnostic.severity}`,
        `message=${diagnostic.message}`,
        diagnostic.path ? `path=${diagnostic.path}` : undefined,
      ]
        .filter((value): value is string => typeof value === "string")
        .join(" "),
    );
  }
}

export function formatDoctorReport(report: LifecycleDoctorReport): string {
  const lines = [
    "Lifecycle Doctor",
    `scope=${report.scope}`,
    `target=${report.targetFilter?.join(",") ?? "all"}`,
  ];

  appendSection(lines, "Environment", report.environment);
  appendSection(lines, "Trust", report.trust);
  appendSection(lines, "Drift", report.drift);
  appendSection(lines, "Ownership", report.ownership);
  appendSection(lines, "Support", report.support);

  return lines.join("\n");
}
