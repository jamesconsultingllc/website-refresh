/**
 * Shared environment-variable normalization for the E2E suite.
 *
 * Both `playwright.config.ts` and the BDD step definitions need to agree on:
 *   - whether we are in "deployed" mode (E2E_BASE_URL set)
 *   - the canonical deployed URL (no trailing slashes, trimmed)
 *   - the test-mode shared secret (trimmed)
 *
 * Computing these in two places risks drift — e.g., the config trimming AND
 * stripping a trailing slash while a step file only trims, which would cause
 * the suite to run in local mode (per the config) while steps take the
 * deployed path (per their own check). Centralize the logic here and let
 * both sides import the same constants.
 */

/**
 * Normalize a base URL: trim whitespace and strip any trailing slashes.
 * Returns undefined if the input is missing or empty after normalization.
 */
export function normalizeBaseUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim().replace(/\/+$/, "");
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export const DEPLOYED_BASE_URL = normalizeBaseUrl(process.env.E2E_BASE_URL);
export const useDeployed = !!DEPLOYED_BASE_URL;
export const TEST_MODE_TOKEN = process.env.E2E_TEST_MODE_TOKEN?.trim() || undefined;
