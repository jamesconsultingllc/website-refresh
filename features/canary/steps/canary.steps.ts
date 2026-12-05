/**
 * Playwright-BDD step definitions for ../canary.feature.
 *
 * Drives a real browser through the live deployed Contact form, lets the
 * Pages Function create a real HubSpot contact + company (and the
 * contact↔company association), then verifies all three via the HubSpot
 * REST API. The fixture teardown archives both the contact and the
 * company.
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
  // Inject the WAF-skip header on EVERY same-origin request via route.continue
  // (browser-side). This preserves the browser's UA/TLS fingerprint, so the
  // request also passes BFM heuristics — the WAF skip rule alone isn't enough
  // because free-tier BFM doesn't honor the http_request_sbfm skip phase.
  await context.route(SAME_ORIGIN_HOST, async (route: Route) => {
    const req = route.request();
    const headers = { ...req.headers(), "x-canary-auth": CANARY_TOKEN! };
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
    // and rapid successive dispatches. Use a unique synthetic SUBDOMAIN of
    // the owned root domain ("canary-<unique>.jamesconsulting.biz") so:
    //   - HubSpot's contact-email validator accepts the format (it rejects
    //     RFC 2606 reserved TLDs like .invalid/.test outright with 400).
    //   - The subdomain has no MX record so no email ever delivers.
    //   - Each run gets a unique company-by-domain hit, so /api/lead's
    //     `linkContactToCompany` ALWAYS creates a fresh company we can
    //     fully archive in teardown — never the user's real company on
    //     the bare jamesconsulting.biz domain.
    const unique = `${RUN_ID}-${RUN_ATTEMPT}-${Date.now()}`;
    const domain = `canary-${unique}.jamesconsulting.biz`;
    const email = `canary@${domain}`;
    const companyName = `Canary Co ${unique}`;
    canary.email = email;
    canary.companyDomain = domain;
    canary.companyName = companyName;
    await page.getByLabel(/^first name/i).fill("Canary");
    await page.getByLabel(/^last name/i).fill("Bot");
    await page.getByLabel(/^email/i).fill(email);
    await page.getByLabel(/^company/i).fill(companyName);
    await page
      .getByLabel(/what can we help with/i)
      .fill(`Automated nightly canary run ${RUN_ID}.`);
  },
);

When("I press the Send message button", async ({ page, canary }) => {
  // Capture the /api/lead status synchronously around the click. We do NOT
  // read response.text() — the form's fetch only reads res.ok/res.status, so
  // the body stream is never consumed by the browser and Playwright's
  // response.text() hangs until the test times out. We assert the contact
  // exists by querying HubSpot directly with the unique canary email.
  const responsePromise = page.waitForResponse(
    (res) =>
      /\/api\/lead(?:\?.*)?$/.test(res.url()) &&
      res.request().method() === "POST",
    { timeout: 20_000 },
  );
  await page.getByRole("button", { name: /send message/i }).click();
  const response = await responsePromise;
  canary.responseStatus = response.status();
});

Then("the form shows a success confirmation", async ({ page, canary }) => {
  try {
    await expect(
      page.getByRole("heading", { name: /message received/i }),
    ).toBeVisible({ timeout: 15_000 });
  } catch (err) {
    // Diagnostics: dump what we captured + any visible error toast text so
    // a failed canary run is debuggable from CI logs alone. We don't read
    // the /api/lead response body — the form's fetch only inspects
    // res.ok/res.status, so the body stream is never consumed by the
    // browser and Playwright's response.text() would hang.
    console.log(
      `[canary] success-UI not visible. responseStatus=${canary.responseStatus}`,
    );
    const toastText = await page
      .locator('[role="status"], [data-state="open"]')
      .allTextContents()
      .catch(() => [] as string[]);
    console.log(`[canary] live-region/toast text: ${JSON.stringify(toastText)}`);
    throw err;
  }
});

Then("the lead API responded with HTTP 200", async ({ canary }) => {
  await expect
    .poll(() => canary.responseStatus, { timeout: 5_000 })
    .toBe(200);
});

Then(
  "the contact exists in HubSpot with the canary email",
  async ({ canary }: { canary: CanaryState }) => {
    expect(canary.email).toBeTruthy();
    // HubSpot's search index has 1–10s eventual consistency for newly created
    // contacts. Poll a few times before failing so a slow index doesn't false-
    // alarm the canary. Each canary run uses a unique email (run id + attempt
    // + timestamp) so this lookup can't false-positive on a stale contact.
    let lastStatus = 0;
    let lastBody = "";
    let found: { id?: string; properties?: { email?: string } } | undefined;
    for (let attempt = 0; attempt < 6; attempt++) {
      const searchRes = await fetch(
        "https://api.hubapi.com/crm/v3/objects/contacts/search",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${HUBSPOT_TOKEN!}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            filterGroups: [
              {
                filters: [
                  {
                    propertyName: "email",
                    operator: "EQ",
                    value: canary.email!.toLowerCase(),
                  },
                ],
              },
            ],
            properties: ["email"],
            limit: 1,
          }),
        },
      );
      lastStatus = searchRes.status;
      const text = await searchRes.text();
      lastBody = text.slice(0, 400);
      if (searchRes.status === 200) {
        const json = JSON.parse(text) as {
          total?: number;
          results?: { id?: string; properties?: { email?: string } }[];
        };
        if ((json.total ?? 0) >= 1 && json.results?.[0]) {
          found = json.results[0];
          break;
        }
      }
      console.log(
        `[canary] HubSpot search attempt ${attempt + 1} status=${lastStatus} bodySnippet=${lastBody}`,
      );
      await new Promise((r) => setTimeout(r, 2_000));
    }
    expect(
      lastStatus,
      `HubSpot search returned ${lastStatus}: ${lastBody}`,
    ).toBe(200);
    expect(
      found,
      `HubSpot did not return a contact for ${canary.email} after retries; last body: ${lastBody}`,
    ).toBeTruthy();
    expect(found?.properties?.email?.toLowerCase()).toBe(
      canary.email!.toLowerCase(),
    );
    if (found?.id) canary.contactId = found.id;
  },
);

Then(
  "the company exists in HubSpot with the canary domain",
  async ({ canary }: { canary: CanaryState }) => {
    expect(canary.companyDomain).toBeTruthy();
    expect(canary.contactId).toBeTruthy();

    // Company creation + association is owned by HubSpot's built-in
    // "Automatically create and associate companies with contacts"
    // automation. The Pages Function only creates the contact; HubSpot
    // derives the company from the contact's email domain server-side
    // and writes the association on its own.
    //
    // Resolution path: list the contact's associated companies (v4),
    // pick the one HubSpot auto-created, then read it back via the v3
    // single-object read and verify its domain matches our synthetic
    // canary subdomain. We deliberately do NOT search by domain — the
    // search index is eventually-consistent and was the source of the
    // previous flake.
    //
    // The v4 associations endpoint and the v3 object read are far more
    // consistent than the search index, but the auto-create+associate
    // automation is itself asynchronous (it fires after the contact is
    // created and can take a moment to land), so we still poll the
    // associations call below until it returns the auto-created company
    // — or give up after the retry budget.
    let lastStatus = 0;
    let lastBody = "";
    let resolvedCompanyId: string | null = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      const res = await fetch(
        `https://api.hubapi.com/crm/v4/objects/contacts/${encodeURIComponent(canary.contactId!)}` +
          `/associations/companies`,
        { headers: { Authorization: `Bearer ${HUBSPOT_TOKEN!}` } },
      );
      lastStatus = res.status;
      const text = await res.text();
      lastBody = text.slice(0, 400);
      if (res.status === 200) {
        const json = JSON.parse(text) as {
          results?: { toObjectId?: number | string }[];
        };
        const ids = (json.results ?? [])
          .map((r) => (r.toObjectId !== undefined ? String(r.toObjectId) : null))
          .filter((v): v is string => !!v);
        if (ids.length > 0) {
          resolvedCompanyId = ids[0];
          break;
        }
      }
      console.log(
        `[canary] HubSpot contact->companies association attempt ${attempt + 1} ` +
          `status=${lastStatus} bodySnippet=${lastBody}`,
      );
      await new Promise((r) => setTimeout(r, 2_000));
    }
    expect(
      lastStatus,
      `HubSpot association list returned ${lastStatus}: ${lastBody}`,
    ).toBe(200);
    expect(
      resolvedCompanyId,
      `HubSpot did not auto-associate any company to contact ${canary.contactId} ` +
        `after retries; last body: ${lastBody}`,
    ).toBeTruthy();
    // Save the id before the confirming read below, so teardown can still
    // archive the company (after its own direct domain check) if that read
    // fails.
    canary.candidateCompanyId = resolvedCompanyId!;

    // Read the resolved company and verify its domain matches the
    // synthetic canary subdomain. The properties read endpoint is
    // immediately consistent, so a single call is enough.
    const compRes = await fetch(
      `https://api.hubapi.com/crm/v3/objects/companies/${encodeURIComponent(
        resolvedCompanyId!,
      )}?properties=domain,name`,
      { headers: { Authorization: `Bearer ${HUBSPOT_TOKEN!}` } },
    );
    const compText = await compRes.text();
    expect(
      compRes.status,
      `HubSpot company read returned ${compRes.status}: ${compText.slice(0, 400)}`,
    ).toBe(200);
    const compJson = JSON.parse(compText) as {
      id?: string;
      properties?: { domain?: string; name?: string };
    };
    expect(compJson.properties?.domain?.toLowerCase()).toBe(
      canary.companyDomain!.toLowerCase(),
    );
    canary.companyId = resolvedCompanyId!;
  },
);

Then(
  "the contact is associated with the canary company",
  async ({ canary }: { canary: CanaryState }) => {
    expect(canary.contactId).toBeTruthy();
    expect(canary.companyId).toBeTruthy();
    // CRM v4 association list endpoint. Object types are PLURAL — singular
    // 404s. Mirrors the path the Pages Function uses to write the
    // association.
    //
    // Same eventual-consistency story as contact + company search: the
    // association graph is also async-indexed, so retry until it shows up
    // (or definitively isn't going to).
    let lastStatus = 0;
    let lastBody = "";
    let associatedIds: string[] = [];
    for (let attempt = 0; attempt < 6; attempt++) {
      const res = await fetch(
        `https://api.hubapi.com/crm/v4/objects/contacts/${encodeURIComponent(canary.contactId!)}` +
          `/associations/companies`,
        { headers: { Authorization: `Bearer ${HUBSPOT_TOKEN!}` } },
      );
      lastStatus = res.status;
      const text = await res.text();
      lastBody = text.slice(0, 400);
      if (res.status === 200) {
        const json = JSON.parse(text) as {
          results?: { toObjectId?: number | string }[];
        };
        associatedIds = (json.results ?? []).map((r) => String(r.toObjectId));
        if (associatedIds.includes(canary.companyId!)) break;
      }
      console.log(
        `[canary] association attempt ${attempt + 1} status=${lastStatus} ` +
          `assocIds=[${associatedIds.join(",")}] expected=${canary.companyId} ` +
          `bodySnippet=${lastBody}`,
      );
      await new Promise((r) => setTimeout(r, 2_000));
    }
    expect(
      lastStatus,
      `HubSpot associations call returned ${lastStatus}: ${lastBody}`,
    ).toBe(200);
    expect(
      associatedIds,
      `Contact ${canary.contactId} not associated with company ` +
        `${canary.companyId} after retries; saw [${associatedIds.join(",")}]; ` +
        `last body: ${lastBody}`,
    ).toContain(canary.companyId);
  },
);
