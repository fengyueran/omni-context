import type { ImportReport } from "../../domain/contracts/import-report.js";
import { validateCapabilityPackage } from "../../domain/contracts/validators/validate-capability-package.js";
import type { PackageSchemaValidationResult } from "../../import-pipeline/diagnostics/build-import-report.js";
import { buildImportReport } from "../../import-pipeline/diagnostics/build-import-report.js";
import { normalizeRecognizedArtifacts } from "../../import-pipeline/normalizers/normalize-recognized-artifacts.js";
import { recognizeSourceSnapshot } from "../../import-pipeline/recognizers/recognize-source-snapshot.js";
import {
  loadGithubSourceSnapshot,
  type GithubSourceInput,
  type GithubSourceProviderDependencies,
} from "../../import-pipeline/source-providers/github-source-provider.js";

function toSchemaError(
  packageId: string,
  errorMessage: string,
): PackageSchemaValidationResult["errors"][number] {
  const [instancePath = "/", ...messageParts] = errorMessage.split(" ");

  return {
    packageId,
    instancePath,
    schemaPath: "#/capability-package",
    message: messageParts.join(" ") || errorMessage,
  };
}

function validatePackages(
  packages: ImportReport["packages"],
): PackageSchemaValidationResult[] {
  return packages.map((capabilityPackage) => {
    const validation = validateCapabilityPackage(capabilityPackage);

    return {
      packageId: capabilityPackage.id,
      valid: validation.valid,
      errors: validation.errors.map((error) =>
        toSchemaError(capabilityPackage.id, error),
      ),
    };
  });
}

/**
 * Import a GitHub capability package repository into a segmented report.
 *
 * The use case preserves the same Phase 2 pipeline shape as local import:
 * GitHub provider -> recognizer -> normalizer -> schema validation -> report.
 * It returns only canonical import facts and diagnostics, without performing
 * installation writes or target-specific rendering. The resulting report keeps
 * the user-facing `ref` alongside the pinned `resolvedRef` commit SHA in
 * `report.source.snapshot`.
 */
export async function importGithubCapabilityPackage(
  input: GithubSourceInput,
  dependencies: GithubSourceProviderDependencies = {},
): Promise<ImportReport> {
  const snapshot = await loadGithubSourceSnapshot(input, dependencies);
  const recognizedArtifacts = await recognizeSourceSnapshot(snapshot);
  const normalized = await normalizeRecognizedArtifacts(recognizedArtifacts);
  const schemaValidationResults = validatePackages(normalized.packages);

  return buildImportReport({
    snapshot,
    recognition: normalized.recognition,
    packages: normalized.packages,
    schemaValidationResults,
    importer: "github-importer",
  });
}
