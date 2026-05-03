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
 *
 * Implementation note: the null check, trim, and replace are split into
 * separate statements so each step is obvious at a glance. (The short form
 * `raw?.trim().replace(...)` is also safe — the optional chain short-circuits
 * the whole expression — but the explicit form is harder to misread.)
 */
export function normalizeBaseUrl(raw: string | undefined): string | undefined {
  if (raw == null) return undefined;
  const trimmed = raw.trim();
  const stripped = trimmed.replace(/\/+$/, "");
  return stripped.length > 0 ? stripped : undefined;
}

export const DEPLOYED_BASE_URL = normalizeBaseUrl(process.env.E2E_BASE_URL);
export const useDeployed = !!DEPLOYED_BASE_URL;
export const TEST_MODE_TOKEN = process.env.E2E_TEST_MODE_TOKEN?.trim() || undefined;
