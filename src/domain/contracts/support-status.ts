/**
 * Explicit support outcomes for an artifact or capability on a target tool.
 */
export const supportStatuses = [
  "native",
  "translated",
  "degraded",
  "unsupported",
] as const;

/**
 * Support status that separates mapping quality from execution policy.
 */
export type SupportStatus = (typeof supportStatuses)[number];
