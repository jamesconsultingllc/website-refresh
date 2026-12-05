/**
 * Playwright-BDD step definitions for ../contact-form.feature.
 *
 * Two execution modes:
 *   - Local (default): boots Vite preview, mocks /api/lead via page.route().
 *   - Deployed (E2E_BASE_URL set): targets the live deployed site, sends
 *     the X-Test-Mode header on the /api/lead request itself (NOT globally —
 *     scoping prevents the token from leaking to third-party origins like
 *     Google Fonts or HubSpot embeds) so the real Cloudflare Pages Function
 *     returns a synthetic success without polluting HubSpot. Scenarios that
 *     simulate network/5xx failures are tagged @local-only and excluded by
 *     `npm run test:e2e:deployed`.
 *
 * Per-scenario state (the `apiCalls` recorder) is provided as a Playwright
 * fixture rather than module-level state. Playwright fixtures are instantiated
 * fresh per test, so concurrent scenarios in the same worker (`fullyParallel: true`)
 * never share or race on the call log.
 */
import { expect, type Route } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { test } from "./fixtures";
import type { ApiCall } from "./fixtures";
// Shared, normalized values — same source as playwright.config.ts so the
// "deployed mode active?" check can never drift between them.
import { TEST_MODE_TOKEN, useDeployed } from "../env";

const { Given, When, Then, Before } = createBdd(test);

Before(async ({ page }) => {
  // Default: don't intercept anything. Each scenario opts in via a Given step.
  await page
    .unrouteAll({ behavior: "wait" })
    .catch((err) => console.warn("[e2e] unrouteAll failed in Before hook:", err));
});

Given("I am on the home page with the Contact section rendered", async ({ page }) => {
  await page.goto("/#contact");
  await expect(page.getByRole("heading", { name: /tell us about your project/i })).toBeVisible();
});

Given("the lead endpoint will return ok", async ({ page, apiCalls }) => {
  // Deployed mode: route handler proxies the page's fetch through
  // `route.fetch` so the response body is buffered in Node BEFORE the
  // page sees `setDone(true)`. The body is then forwarded via
  // `route.fulfill({ body: text })`. This is necessary because the form
  // (`src/pages/Index.tsx`) only reads `res.ok` / `res.status` and never
  // touches the body — without an explicit Node-side buffer, a downstream
  // `response.json()` (e.g. from a `page.on('response')` listener) hangs
  // until the test ends, because the browser has nothing left to hand
  // back. Page-closed errors during the upstream fetch / fulfill are
  // swallowed: the page is gone anyway, and the missing
  // `responseStatus` makes the Then assertion fail with the real cause
  // visible in the warning log.
  //
  // The X-Test-Mode token is scoped to this URL pattern, so it never
  // leaks to third-party origins (Google Fonts, HubSpot embeds, etc.).
  // We still assert `testMode: true` in the response body so a missing
  // or mismatched E2E_TEST_MODE_TOKEN on the deployed env can't
  // silently route submissions through to real HubSpot.
  //
  // Local mode: `route.fulfill` with a canned 200 body. No real network.
  await page.route("**/api/lead", async (route: Route) => {
    const req = route.request();
    const call: ApiCall = {
      url: req.url(),
      method: req.method(),
      postData: req.postData(),
      contentType: await req.headerValue("content-type"),
    };
    apiCalls.push(call);
    if (useDeployed) {
      const headers = { ...req.headers() };
      if (TEST_MODE_TOKEN) headers["x-test-mode"] = TEST_MODE_TOKEN;
      try {
        const upstream = await route.fetch({ headers });
        const text = await upstream.text();
        call.responseStatus = upstream.status();
        try {
          call.responseBody = JSON.parse(text);
        } catch (err) {
          // Deployed env returned a non-JSON body (e.g. Cloudflare
          // challenge page on a wrong E2E_TEST_MODE_TOKEN). Surface the
          // cause; the Then assertion will fail on `responseBody`.
          console.warn(
            `[e2e] /api/lead returned non-JSON status=${upstream.status()}:`,
            err
          );
          call.responseBody = undefined;
        }
        // `upstream.text()` already decoded any compression. Strip
        // headers that describe the on-the-wire encoding/length so the
        // browser doesn't try to re-decompress the already-decoded body
        // (would produce garbled UTF-8) or trip on a length mismatch.
        const fulfillHeaders = { ...upstream.headers() };
        delete fulfillHeaders["content-encoding"];
        delete fulfillHeaders["content-length"];
        delete fulfillHeaders["transfer-encoding"];
        await route.fulfill({
          status: upstream.status(),
          headers: fulfillHeaders,
          body: text,
        });
      } catch (err) {
        // Match Playwright's teardown messages specifically (e.g.
        // "Target page, context or browser has been closed", "Target
        // closed") so an unrelated network "connection closed" error
        // doesn't get silently swallowed and leave the test hanging.
        if (err instanceof Error && /target.*closed/i.test(err.message)) {
          console.warn(
            `[e2e] /api/lead route dropped by page teardown: ${err.message}`
          );
          // Best-effort abort so Playwright doesn't stall on an
          // unhandled route. If the page is genuinely gone the abort
          // will throw too — swallow that secondary error. Also stamp
          // a sentinel responseStatus so the eventual `expect.poll`
          // failure (which still has to time out) reports a real
          // value (`0` — teardown observed) instead of `undefined`,
          // making "page closed mid-flight" easy to recognize in CI
          // logs vs. "route handler never ran".
          call.responseStatus = 0;
          await route.abort("failed").catch(() => undefined);
          return;
        }
        throw err;
      }
    } else {
      // Mirror what we fulfill so the response-assertion step can verify a
      // consistent shape in local mode too. Otherwise the assertion is
      // useDeployed-only and silently degrades to `expect(undefined)`.
      const localBody = { ok: true, id: "111", deduped: false, companyId: null };
      call.responseStatus = 200;
      call.responseBody = localBody;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(localBody),
      });
    }
  });
});

Given("the lead endpoint cannot be reached", async ({ page, apiCalls }) => {
  await page.route("**/api/lead", async (route) => {
    const req = route.request();
    apiCalls.push({
      url: req.url(),
      method: req.method(),
      postData: null,
      contentType: await req.headerValue("content-type"),
    });
    await route.abort("failed");
  });
});

Given("the lead endpoint returns HTTP 500", async ({ page, apiCalls }) => {
  await page.route("**/api/lead", async (route) => {
    const req = route.request();
    apiCalls.push({
      url: req.url(),
      method: req.method(),
      postData: null,
      contentType: await req.headerValue("content-type"),
    });
    await route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"upstream_error"}' });
  });
});

Given("I have entered my first and last name", async ({ page }) => {
  await page.getByLabel(/^first name/i).fill("Ada");
  await page.getByLabel(/^last name/i).fill("Lovelace");
});

Given("I have entered a malformed email", async ({ page }) => {
  await page.getByLabel(/^email/i).fill("not-an-email");
});

Given("I have filled in the form with valid data", async ({ page }) => {
  await page.getByLabel(/^first name/i).fill("Ada");
  await page.getByLabel(/^last name/i).fill("Lovelace");
  await page.getByLabel(/^email/i).fill("ada@analytical.engine");
  await page.getByLabel(/^company/i).fill("Analytical Engine Co");
  await page.getByLabel(/what can we help with/i).fill("Hello!");
});

When("I press the Send message button without filling anything in", async ({ page }) => {
  await page.getByRole("button", { name: /send message/i }).click();
});

When("I press the Send message button", async ({ page }) => {
  await page.getByRole("button", { name: /send message/i }).click();
});

Then("no network request is made", async ({ page, apiCalls }) => {
  // Deterministic: wait for a /api/lead request that we expect to never happen.
  // `waitForRequest` resolves on a matching request or rejects on timeout — we
  // only swallow the timeout (the "no request" path) and re-throw anything else.
  // If `waitForRequest` resolves, a request *was* observed and the step must fail.
  let requestObserved = false;
  try {
    await page.waitForRequest("**/api/lead", { timeout: 300 });
    requestObserved = true;
  } catch (err) {
    if (!(err instanceof Error) || !/Timeout .* exceeded/i.test(err.message)) {
      throw err;
    }
  }
  expect(requestObserved).toBe(false);
  expect(apiCalls).toHaveLength(0);
});

Then("every required field is marked aria-invalid", async ({ page }) => {
  await expect(page.getByLabel(/^first name/i)).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel(/^last name/i)).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel(/^email/i)).toHaveAttribute("aria-invalid", "true");
});

Then("the email field is marked aria-invalid", async ({ page }) => {
  await expect(page.getByLabel(/^email/i)).toHaveAttribute("aria-invalid", "true");
});

Then('the email field\'s described-by error reads {string}', async ({ page }, expected: string) => {
  const email = page.getByLabel(/^email/i);
  const describedBy = await email.getAttribute("aria-describedby");
  expect(describedBy).toBe("email-error");
  await expect(page.locator("#email-error")).toHaveText(new RegExp(expected, "i"));
});

Then('exactly one POST is sent to {string}', async ({ apiCalls }, urlSuffix: string) => {
  expect(apiCalls.filter((c) => c.method === "POST" && c.url.endsWith(urlSuffix))).toHaveLength(1);
});

Then('the request Content-Type is {string}', async ({ apiCalls }, expectedContentType: string) => {
  expect(apiCalls).toHaveLength(1);
  // Real header assertion — the body still needs to be valid JSON to back up the contract.
  const actual = apiCalls[0].contentType ?? "";
  expect(actual.toLowerCase()).toContain(expectedContentType.toLowerCase());
  expect(() => JSON.parse(apiCalls[0].postData ?? "")).not.toThrow();
});

Then("the lead API response confirms a successful submission", async ({ apiCalls }) => {
  // The Pages Function MUST return a successful response. In deployed mode
  // we additionally require `testMode: true` to prove the function took the
  // X-Test-Mode short-circuit. Without that proof, a missing/mismatched
  // E2E_TEST_MODE_TOKEN on the deployed env would silently route submissions
  // through to real HubSpot, pollute the CRM, and still let the success UI
  // render. In local mode we mirror the canned mock body so the same
  // assertion shape works in both modes.
  //
  // The `When` step ("press the Send message button") returns as soon as
  // the click is dispatched — not when the page's fetch resolves. In
  // deployed mode the route handler still has the upstream `route.fetch`
  // round-trip in flight at this point, so `responseStatus` may not yet
  // be set. `expect.poll` waits for the route handler to complete; in
  // local mode it resolves on the first tick (mock fulfills synchronously).
  await expect
    .poll(
      () => {
        const last = apiCalls.at(-1);
        if (!last) {
          throw new Error(
            "No lead API call was recorded — the route handler never fired. Check that the route was registered before the click and that the form submitted to /api/lead.",
          );
        }
        return last.responseStatus;
      },
      { timeout: 5_000 },
    )
    .toBe(200);
  const last = apiCalls.at(-1)!;
  if (useDeployed) {
    expect(last.responseBody).toEqual(expect.objectContaining({ ok: true, testMode: true }));
  } else {
    expect(last.responseBody).toEqual(expect.objectContaining({ ok: true }));
  }
});

Then("the form shows a success confirmation", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /message received/i })).toBeVisible({ timeout: 5_000 });
});

Then('a destructive toast mentions {string}', async ({ page }, supportEmail: string) => {
  // Scope to the toast viewport (an ARIA region named "Notifications ...").
  // Radix Toast also briefly mirrors the text into a visually-hidden
  // role="status" announcer portalled to <body>, so an unscoped getByText
  // would match twice and trip strict mode.
  const toasts = page.getByRole("region", { name: /notifications/i });
  await expect(toasts.getByText(new RegExp(supportEmail.replace(/\./g, "\\."), "i"))).toBeVisible({
    timeout: 5_000,
  });
});
