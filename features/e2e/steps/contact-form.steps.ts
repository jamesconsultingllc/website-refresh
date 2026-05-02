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
import { expect, type Response, type Route } from "@playwright/test";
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
  // Always record the outbound request so contract assertions still work.
  //
  // Deployed mode (E2E_BASE_URL set):
  //   - Route handler does header injection ONLY (`route.continue({ headers })`).
  //     No `route.fetch` round-trip in the Node-side test runner. That round
  //     trip created a race: the route handler stayed `await`ing on
  //     `route.fetch` -> `response.json()` -> `route.fulfill`, while the page's
  //     own fetch had already resolved (the form rendered the success state),
  //     and Playwright tore down the route handler with
  //     "Target page, context or browser has been closed". The handler is now
  //     fire-and-forget from the page's perspective.
  //   - Response capture moves to a `page.on('response')` listener (set up
  //     below) so the browser-side request/response flow stays untouched.
  //   - The X-Test-Mode token is scoped to this URL pattern, so it never
  //     leaks to third-party origins (Google Fonts, HubSpot embeds, etc.).
  //   - We still assert `testMode: true` in the response body so a missing or
  //     mismatched E2E_TEST_MODE_TOKEN on the deployed env can't silently
  //     route submissions through to real HubSpot.
  //
  // Local mode: unchanged — `route.fulfill` with a canned 200 body. No real
  // network. Response is recorded synchronously alongside the request.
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
      await route.continue({ headers });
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

  if (useDeployed) {
    // Pair response → recorded apiCall by scanning for the most recent
    // unmatched POST to /api/lead. The load-bearing assumption is that
    // each scenario submits the contact form exactly once, so "last
    // unmatched" is unambiguous; if that ever changes (e.g. a scenario
    // submits twice), this strategy needs revisiting.
    //
    // We can't pair by Playwright Request-object identity here: when
    // `route.continue({ headers })` rewrites headers, Playwright can
    // surface a different Request reference to the response listener
    // than the one observed inside the route handler, so a WeakMap
    // keyed on the Request silently misses and `responseStatus` stays
    // undefined.
    //
    // Body buffering happens here, against the resource cache, while
    // the page is still alive — the polling assertion in the matching
    // Then step keeps the test (and therefore the page) open until
    // this completes.
    page.on("response", async (response: Response) => {
      const req = response.request();
      if (req.method() !== "POST" || !response.url().endsWith("/api/lead")) {
        return;
      }
      const match = [...apiCalls]
        .reverse()
        .find((c) => c.method === "POST" && c.responseStatus === undefined);
      if (!match) {
        // Either we never recorded this request (unrelated /api/lead
        // from some other route handler) or the response listener
        // already populated every recorded call (defensive against
        // duplicate response events on redirects).
        return;
      }
      // If the deployed env returns an HTML error page (e.g. wrong
      // E2E_TEST_MODE_TOKEN, Cloudflare challenge), `response.json()`
      // throws here. We log loudly so CI surfaces the actual cause
      // instead of a bare `Received: undefined` from the polling
      // assertion downstream.
      let body: unknown;
      try {
        body = await response.json();
      } catch (err) {
        console.warn(
          `[e2e] response.json() failed for ${response.url()} status=${response.status()}:`,
          err
        );
        body = undefined;
      }
      match.responseStatus = response.status();
      match.responseBody = body;
    });
  }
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
  // In deployed mode the response is populated asynchronously by the
  // `page.on('response')` listener registered in the matching Given step, so
  // we poll until the last apiCall has `responseStatus` set rather than
  // reading it once and racing the listener. `expect.poll` keeps the test
  // body — and therefore the page — alive until the body has been buffered.
  await expect
    .poll(() => apiCalls.at(-1)?.responseStatus, { timeout: 5_000 })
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
  await expect(page.getByText(new RegExp(supportEmail.replace(/\./g, "\\."), "i"))).toBeVisible({
    timeout: 5_000,
  });
});
