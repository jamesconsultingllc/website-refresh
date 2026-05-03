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
  // Deployed mode (success): the route handler proxies the page's fetch
  //   through `route.fetch({ headers })` (which forwards the X-Test-Mode
  //   token without leaking it globally), buffers the response body in
  //   Node, writes status/body onto the matching `ApiCall`, then forwards
  //   the response to the page via `route.fulfill({ body: text })`. The
  //   click step returns once the form's `fetch` promise resolves, but
  //   the route handler's upstream `route.fetch` round-trip can still be
  //   in flight at that point — assertions that read `responseStatus`/
  //   `responseBody` MUST `expect.poll` until the handler finishes.
  //   Earlier versions used `route.continue` + a `page.on('response')`
  //   listener instead; that approach hung when the form only read
  //   `res.ok`/`res.status` (never the body) because `response.json()`
  //   in Node has nothing to consume. If you reintroduce a listener-
  //   based capture, polling on the populated field is still the only
  //   safe synchronization — `page.waitForResponse` resolves on the
  //   response event but the listener that writes onto `ApiCall` runs
  //   in a separate microtask.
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
