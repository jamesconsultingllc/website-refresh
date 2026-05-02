/**
 * Shared Playwright test fixture for all BDD step files.
 *
 * Per playwright-bdd's design, every step file must use the SAME `test` instance
 * via `createBdd(test)` so they share fixtures. Module-level state in step files
 * isn't safe under `fullyParallel: true` because Playwright can run scenarios
 * concurrently within a worker. Fixtures are instantiated fresh per test, so
 * scenario-scoped state (like the `apiCalls` recorder) lives here.
 *
 * To add a new shared fixture, extend below and import `test` in your step file:
 *   import { test } from "./fixtures";
 *   const { Given, When, Then } = createBdd(test);
 */
import { test as base } from "playwright-bdd";

export type ApiCall = {
  url: string;
  method: string;
  postData: string | null;
  contentType: string | null;
  // Only populated in deployed mode where the request is allowed to reach the
  // real /api/lead Pages Function (via `route.fetch` + `route.fulfill`). Local
  // mode synthesizes a response via `route.fulfill` without ever calling the
  // network, so there is no observed response body to record.
  responseStatus?: number;
  responseBody?: unknown;
};

export const test = base.extend<{ apiCalls: ApiCall[] }>({
  // Fresh array per scenario; discarded after `use` returns. Never shared across
  // scenarios, so concurrent execution can't cause cross-test interference.
  apiCalls: async ({}, use) => {
    const calls: ApiCall[] = [];
    // eslint-disable-next-line react-hooks/rules-of-hooks -- Playwright fixture API; not a React hook.
    await use(calls);
  },
});
