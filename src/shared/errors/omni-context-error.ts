/**
 * Base error for Omni Context domain and validation failures.
 */
export class OmniContextError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "OmniContextError";
  }
}
