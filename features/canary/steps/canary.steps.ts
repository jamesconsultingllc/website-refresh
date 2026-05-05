/**
 * Playwright-BDD step definitions for ../canary.feature.
 *
 * Drives a real browser through the live deployed Contact form, lets the
 * Pages Function create a real HubSpot contact, then verifies the contact
 * via the HubSpot REST API. The fixture teardown archives the contact.
 *
 * Cloudflare Bot Fight Mode blocks the GH Actions runner ASN at the edge
 * before requests reach the Pages Function. The X-Canary-Auth header pairs
 * with a Cloudflare WAF "Skip" custom rule that bypasses bot/managed
 * protections only when the header value matches CANARY_BYPASS_TOKEN.
 *
 * The header is injected at the routing layer (scoped to *.jamesconsulting.biz)
 * rather than via `use.extraHTTPHeaders`, so the token isn't leaked to
 * third-party CDNs the page may load (Google Fonts, HubSpot tracking, etc.).
 */
import { expect, type Route } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { test, type CanaryState } from "./fixtures";

const { Given, When, Then, Before } = createBdd(test);

const CANARY_TOKEN = process.env.CANARY_BYPASS_TOKEN?.trim();
const HUBSPOT_TOKEN = process.env.HUBSPOT_PRIVATE_APP_TOKEN?.trim();
const EMAIL_DOMAIN =
  process.env.CANARY_EMAIL_DOMAIN?.trim() || "jamesconsulting.biz";
const RUN_ID = process.env.GITHUB_RUN_ID || `local-${Date.now()}`;
const RUN_ATTEMPT = process.env.GITHUB_RUN_ATTEMPT || "1";

if (!CANARY_TOKEN) {
  throw new Error(
    "CANARY_BYPASS_TOKEN must be set for the canary suite — without it, " +
      "the Cloudflare WAF will block the GH runner before reaching /api/lead.",
  );
}
if (!HUBSPOT_TOKEN) {
  throw new Error(
    "HUBSPOT_PRIVATE_APP_TOKEN must be set for the canary suite — required " +
      "to verify and archive the synthetic contact.",
  );
}

// Match jamesconsulting.biz and any subdomain (www., release-..., etc.) so
// the bypass header rides every same-origin request — page navigation,
// assets, and the form's POST. Third-party origins fall through unmodified.
const SAME_ORIGIN_HOST = /^https?:\/\/(?:[^/]*\.)?jamesconsulting\.biz\//;

Before(async ({ context, canary, page }) => {
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      console.log(`[canary][page-${msg.type()}] ${msg.text()}`);
    }
  });
  page.on("pageerror", (err) => {
    console.log(`[canary][pageerror] ${err.message}`);
  });
  await context.route(SAME_ORIGIN_HOST, async (route: Route) => {
    const req = route.request();
    const headers = { ...req.headers(), "x-canary-auth": CANARY_TOKEN! };

    // For the form submit, proxy through `route.fetch` + `route.fulfill` so
    // we can buffer the JSON body in Node and assert the HubSpot contact id
    // even though the form only reads `res.ok` / `res.status`. Mirrors the
    // pattern used by features/e2e/steps/contact-form.steps.ts.
    if (req.method() === "POST" && /\/api\/lead$/.test(req.url())) {
      try {
        const upstream = await route.fetch({ headers });
        const text = await upstream.text();
        canary.responseStatus = upstream.status();
        try {
          canary.responseBody = JSON.parse(text);
          const id = (canary.responseBody as { id?: unknown })?.id;
          if (typeof id === "string" && id.length > 0) {
            canary.contactId = id;
          }
        } catch (err) {
          console.warn(
            `[canary] /api/lead returned non-JSON status=${upstream.status()}:`,
            err,
          );
          canary.responseBody = null;
        }
        // `upstream.text()` already decoded compression; strip wire-encoding
        // headers so the browser doesn't try to re-decompress.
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
        if (err instanceof Error && /target.*closed/i.test(err.message)) {
          console.warn(
            `[canary] /api/lead route dropped by page teardown: ${err.message}`,
          );
          canary.responseStatus = 0;
          await route.abort("failed").catch(() => undefined);
          return;
        }
        throw err;
      }
      return;
    }

    await route.continue({ headers });
  });
});

Given(
  "I am on the deployed home page with the Contact section rendered",
  async ({ page }) => {
    await page.goto("/#contact");
    await expect(
      page.getByRole("heading", { name: /tell us about your project/i }),
    ).toBeVisible();
  },
);

When(
  "I fill in the Contact form with synthetic canary data",
  async ({ page, canary }) => {
    // run id + attempt + ms timestamp guarantees uniqueness across re-runs
    // and rapid successive dispatches, defending against HubSpot's
    // duplicate-by-email handling.
    const email = `canary+${RUN_ID}-${RUN_ATTEMPT}-${Date.now()}@${EMAIL_DOMAIN}`;
    canary.email = email;
    await page.getByLabel(/^first name/i).fill("Canary");
    await page.getByLabel(/^last name/i).fill("Bot");
    await page.getByLabel(/^email/i).fill(email);
    await page
      .getByLabel(/what can we help with/i)
      .fill(`Automated nightly canary run ${RUN_ID}.`);
  },
);

When("I press the Send message button", async ({ page }) => {
  await page.getByRole("button", { name: /send message/i }).click();
});

Then("the form shows a success confirmation", async ({ page, canary }) => {
  try {
    await expect(
      page.getByRole("heading", { name: /message received/i }),
    ).toBeVisible({ timeout: 15_000 });
  } catch (err) {
    // Diagnostics: dump what the route handler captured + any visible error
    // toast text so a failed canary run is debuggable from CI logs alone.
    const bodySnippet =
      typeof canary.responseBody === "string"
        ? canary.responseBody.slice(0, 400)
        : JSON.stringify(canary.responseBody)?.slice(0, 400);
    console.log(
      `[canary] success-UI not visible. responseStatus=${canary.responseStatus} bodySnippet=${bodySnippet}`,
    );
    const toastText = await page
      .locator('[role="status"], [data-state="open"]')
      .allTextContents()
      .catch(() => [] as string[]);
    console.log(`[canary] live-region/toast text: ${JSON.stringify(toastText)}`);
    throw err;
  }
});

Then(
  "the lead API response contains a HubSpot contact id",
  async ({ canary }) => {
    // The success-confirmation step already waited for the form's fetch
    // to resolve, so the route handler should have populated the response.
    // expect.poll guards against any residual scheduling skew.
    await expect
      .poll(() => canary.responseStatus, { timeout: 5_000 })
      .toBe(200);
    expect(canary.responseBody).toEqual(
      expect.objectContaining({ ok: true }),
    );
    // The canary deliberately does NOT send X-Test-Mode, so the function
    // must not return testMode:true — that would silently mean we hit the
    // short-circuit instead of HubSpot.
    expect(
      (canary.responseBody as { testMode?: boolean })?.testMode,
    ).not.toBe(true);
    expect(canary.contactId).toBeTruthy();
  },
);

Then(
  "the contact exists in HubSpot with the canary email",
  async ({ canary }: { canary: CanaryState }) => {
    expect(canary.contactId).toBeTruthy();
    const res = await fetch(
      `https://api.hubapi.com/crm/v3/objects/contacts/${encodeURIComponent(canary.contactId!)}`,
      { headers: { Authorization: `Bearer ${HUBSPOT_TOKEN!}` } },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      properties?: { email?: string };
    };
    expect(json.properties?.email?.toLowerCase()).toBe(
      canary.email!.toLowerCase(),
    );
  },
);
