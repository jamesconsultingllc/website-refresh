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
  // Populated for the matching POST /api/lead request when the route
  // handler successfully fulfills (local mode) or observes a real response
  // (deployed mode). NOT populated for the negative-path steps:
  //   - `the lead endpoint cannot be reached` aborts via `route.abort`
  //     and never produces a response at all.
  //   - `the lead endpoint returns HTTP 500` DOES fulfill a response
  //     (`route.fulfill({ status: 500, ... })`), but its handler never
  //     copies that fulfilled response onto the recorded `ApiCall`, so
  //     the fields stay unset. Success-only assertions don't run on the
  //     500 scenario anyway; if you add assertions around the 500 path
  //     later, populate these fields from inside that step's handler.
  // Treat these as optional everywhere except the `lead API response
  // confirms a successful submission` Then step.
  //
  // Local mode (success): written synchronously alongside the request
  //   inside the `route.fulfill` handler.
  //
  // Deployed mode (success): written asynchronously by a
  //   `page.on('response')` listener (see `the lead endpoint will return
  //   ok` step). The route handler itself only injects the X-Test-Mode
  //   header via `route.continue` and returns immediately, leaving the
  //   request/response flow entirely browser-side. Assertions that depend
  //   on these fields MUST poll until the listener fires (`expect.poll`
  //   on the recorded `responseStatus`/`responseBody`). Note that
  //   `page.waitForResponse` is NOT a substitute: it resolves on the
  //   network response event, but the listener that copies status/body
  //   onto the matching `ApiCall` runs in a separate microtask AFTER
  //   `response.json()` resolves, so reading the call immediately after
  //   `waitForResponse` resolves will still race against the populator.
  //   Polling on the field itself is the only synchronization that
  //   actually waits for the data the assertion reads.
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
