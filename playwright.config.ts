import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";

const testDir = defineBddConfig({
  features: "features/e2e/**/*.feature",
  steps: "features/e2e/steps/**/*.ts",
});

const PORT = 4173;

// When E2E_BASE_URL is set (CI deployed-URL run), tests target the live site
// and the local Vite preview is skipped. Otherwise we boot a local preview.
const DEPLOYED_BASE_URL = process.env.E2E_BASE_URL?.trim();
const useDeployed = !!DEPLOYED_BASE_URL;

// Forward the test-mode shared secret to every browser request so the deployed
// /api/lead function returns a synthetic success without polluting HubSpot.
// Only set when present — Playwright rejects undefined header values.
const extraHTTPHeaders: Record<string, string> = {};
if (useDeployed && process.env.E2E_TEST_MODE_TOKEN) {
  extraHTTPHeaders["X-Test-Mode"] = process.env.E2E_TEST_MODE_TOKEN;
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
    extraHTTPHeaders: Object.keys(extraHTTPHeaders).length ? extraHTTPHeaders : undefined,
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
