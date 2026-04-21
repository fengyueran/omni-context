import type { ImportReport } from "../../domain/contracts/import-report.js";
import { validateCapabilityPackage } from "../../domain/contracts/validators/validate-capability-package.js";
import type { SourceProviderInput } from "../../import-pipeline/contracts/source-provider.js";
import type { PackageSchemaValidationResult } from "../../import-pipeline/diagnostics/build-import-report.js";
import { buildImportReport } from "../../import-pipeline/diagnostics/build-import-report.js";
import { normalizeRecognizedArtifacts } from "../../import-pipeline/normalizers/normalize-recognized-artifacts.js";
import { recognizeSourceSnapshot } from "../../import-pipeline/recognizers/recognize-source-snapshot.js";
import { loadLocalSourceSnapshot } from "../../import-pipeline/source-providers/local-source-provider.js";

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
 * Import a local capability package directory into a segmented report.
 *
 * The use case executes the Phase 2 pipeline in order:
 * local provider -> recognizer -> normalizer -> schema validation -> report
 * assembly. It performs no target file writes and does not resolve conflicts.
 */
export async function importLocalCapabilityPackage(
  input: SourceProviderInput,
): Promise<ImportReport> {
  const snapshot = await loadLocalSourceSnapshot(input);
  const recognizedArtifacts = await recognizeSourceSnapshot(snapshot);
  const normalized = await normalizeRecognizedArtifacts(recognizedArtifacts);
  const schemaValidationResults = validatePackages(normalized.packages);

  return buildImportReport({
    snapshot,
    recognition: normalized.recognition,
    packages: normalized.packages,
    schemaValidationResults,
  });
}
