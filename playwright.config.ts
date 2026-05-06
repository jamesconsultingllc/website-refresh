import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";
import { DEPLOYED_BASE_URL, TEST_MODE_TOKEN, useDeployed } from "./features/e2e/env";

// Canary mode: opt-in via CANARY_MODE=1. Selects a different feature set
// (live HubSpot round-trip against the deployed site, no X-Test-Mode short-
// circuit) and skips the local webServer. Kept as a sibling project rather
// than a separate config so the same `playwright` install + bddgen pipeline
// covers both flows; the workflow gates which one actually runs.
const isCanary = process.env.CANARY_MODE === "1";
const CANARY_TOKEN = process.env.CANARY_BYPASS_TOKEN?.trim();

const testDir = defineBddConfig({
  features: isCanary
    ? "features/canary/**/*.feature"
    : "features/e2e/**/*.feature",
  steps: isCanary
    ? "features/canary/steps/**/*.ts"
    : "features/e2e/steps/**/*.ts",
});

const PORT = 4173;

// Single source of truth for "are we testing the deployed site?" — both the
// Playwright config and the step definitions import the same normalized
// values from features/e2e/env.ts so they can't drift.

// Forward the test-mode shared secret to the deployed /api/lead function so it
// short-circuits without writing to HubSpot. We DO NOT set this header globally
// via `use.extraHTTPHeaders` because that leaks the token to every request the
// browser makes, including third-party origins (Google Fonts, HubSpot embed,
// etc. loaded from index.html). Instead the token is exposed here and step
// definitions inject it via `route.fetch({ headers })` + `route.fulfill({ response })`
// on /api/lead requests only — that pattern lets us also observe the response
// body and assert `testMode: true`. Step definitions read this token from
// the same shared env module.
if (!isCanary && useDeployed && !TEST_MODE_TOKEN) {
  throw new Error(
    "E2E_BASE_URL is set (deployed mode) but E2E_TEST_MODE_TOKEN is missing. " +
      "Refusing to run — without the token the deployed /api/lead would create " +
      "real HubSpot contacts on every test. Set E2E_TEST_MODE_TOKEN to the value " +
      "configured as a Cloudflare Pages secret on the target environment.",
  );
}

if (isCanary) {
  if (!DEPLOYED_BASE_URL) {
    throw new Error(
      "CANARY_MODE=1 requires E2E_BASE_URL to point at the deployed site (e.g. " +
        "https://www.jamesconsulting.biz).",
    );
  }
  if (!CANARY_TOKEN) {
    throw new Error(
      "CANARY_MODE=1 requires CANARY_BYPASS_TOKEN — the shared secret paired " +
        "with the Cloudflare WAF skip rule.",
    );
  }
  // Trim before the empty-check so a whitespace-only value fails fast here
  // instead of further down in the canary steps (which also trim and would
  // otherwise throw a less obvious error). Matches the pattern used for
  // CANARY_BYPASS_TOKEN above.
  if (!process.env.HUBSPOT_PRIVATE_APP_TOKEN?.trim()) {
    throw new Error(
      "CANARY_MODE=1 requires HUBSPOT_PRIVATE_APP_TOKEN to verify and archive " +
        "the synthetic contact.",
    );
  }
}

export default defineConfig({
  testDir,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: useDeployed || isCanary ? DEPLOYED_BASE_URL : `http://localhost:${PORT}`,
    // Playwright traces, videos, and screenshots can capture network request
    // headers verbatim — including the X-Test-Mode and X-Canary-Auth shared
    // secrets that step definitions inject into /api/lead requests. CI
    // uploads `playwright-report/` (and the trace inside it) as an artifact
    // on failure, which would expose those tokens to anyone with read access
    // to workflow artifacts. So in deployed and canary modes we disable all
    // three. Local mode never sees the real token (mocks only), so traces
    // stay on for debuggability.
    trace: useDeployed || isCanary ? "off" : "on-first-retry",
    // Videos are off in both modes — local runs already retain a screenshot
    // on failure (above) and the trace gives full reproduction context.
    // Adding video would only inflate report size for marginal debug value.
    // Kept as a plain literal (rather than a useDeployed conditional) so
    // intent is explicit and not mistakable for a missed local-mode setting.
    video: "off",
    screenshot: useDeployed || isCanary ? "off" : "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  // Canary and deployed-e2e modes both target a live URL — no local webServer.
  ...(useDeployed || isCanary
    ? {}
    : {
        webServer: {
          // Local mode: build + preview with route-mocked /api/lead.
          command: `npm run build -- --mode development && npx vite preview --port ${PORT} --strictPort`,
          url: `http://localhost:${PORT}`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }),
});
