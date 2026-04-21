import { mkdir } from "node:fs/promises";

import * as tar from "tar";

import { OmniContextError } from "../errors/omni-context-error.js";

export interface ExtractTarballInput {
  tarballPath: string;
  destinationDirectory: string;
}

export async function extractTarball(
  input: ExtractTarballInput,
): Promise<string> {
  try {
    await mkdir(input.destinationDirectory, { recursive: true });
    await tar.x({
      file: input.tarballPath,
      cwd: input.destinationDirectory,
      strip: 1,
    });

    return input.destinationDirectory;
  } catch (error) {
    throw new OmniContextError(
      `Failed to extract tarball ${input.tarballPath}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
