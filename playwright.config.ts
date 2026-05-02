import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";

const testDir = defineBddConfig({
  features: "features/e2e/**/*.feature",
  steps: "features/e2e/steps/**/*.ts",
});

const PORT = 4173;

// Single source of truth for "are we testing the deployed site?" — both the
// Playwright config and the step definitions key off E2E_BASE_URL alone, so
// they can't drift. Setting only E2E_BASE_URL flips the entire suite into
// deployed mode (no local webServer, route handlers fall through to the
// network, baseURL points at the live site).
//
// Strip a trailing slash so concatenations like `${baseURL}/api/lead` don't
// yield `https://host//api/lead` (some CDNs/proxies treat that as a different
// path or reject it).
const DEPLOYED_BASE_URL = process.env.E2E_BASE_URL?.trim().replace(/\/+$/, "");
const useDeployed = !!DEPLOYED_BASE_URL;

// Forward the test-mode shared secret to the deployed /api/lead function so it
// short-circuits without writing to HubSpot. We DO NOT set this header globally
// via `use.extraHTTPHeaders` because that leaks the token to every request the
// browser makes, including third-party origins (Google Fonts, HubSpot embed,
// etc. loaded from index.html). Instead the token is exposed here and step
// definitions inject it via `route.fetch({ headers })` + `route.fulfill({ response })`
// on /api/lead requests only — that pattern lets us also observe the response
// body and assert `testMode: true`. Step definitions read this token from
// process.env directly.
const TEST_MODE_TOKEN = process.env.E2E_TEST_MODE_TOKEN?.trim();
if (useDeployed && !TEST_MODE_TOKEN) {
  throw new Error(
    "E2E_BASE_URL is set (deployed mode) but E2E_TEST_MODE_TOKEN is missing. " +
      "Refusing to run — without the token the deployed /api/lead would create " +
      "real HubSpot contacts on every test. Set E2E_TEST_MODE_TOKEN to the value " +
      "configured as a Cloudflare Pages secret on the target environment.",
  );
}

export default defineConfig({
  testDir,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: useDeployed ? DEPLOYED_BASE_URL : `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  ...(useDeployed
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
