/**
 * Playwright-BDD test fixture for the live HubSpot canary suite.
 *
 * Per-scenario state (`canary`) holds the synthetic email + company, the
 * captured `/api/lead` response, and the HubSpot contact + company ids
 * created by that submission. The fixture's teardown phase (after
 * `await use(...)` returns) archives the contact AND company via the
 * HubSpot REST API as a best-effort cleanup so the CRM doesn't accumulate
 * canary noise — including when the test fails partway through, since
 * Playwright always runs fixture teardown.
 *
 * The fixture is intentionally separate from `features/e2e/steps/fixtures.ts`
 * because the canary's response capture, route-injection contract, and
 * HubSpot-cleanup lifetime differ from the user-journey suite.
 */
import { test as base } from "playwright-bdd";

export type CanaryState = {
  email?: string;
  companyName?: string;
  companyDomain?: string;
  contactId?: string;
  companyId?: string;
  responseStatus?: number;
  responseBody?: { ok?: boolean; id?: string; testMode?: boolean } | null;
};

const HUBSPOT_TOKEN = process.env.HUBSPOT_PRIVATE_APP_TOKEN?.trim();

async function archive(
  objectType: "contacts" | "companies",
  id: string,
): Promise<void> {
  if (!HUBSPOT_TOKEN) {
    console.warn(
      `[canary] cleanup skipped for ${objectType} ${id}: ` +
        `HUBSPOT_PRIVATE_APP_TOKEN not set in process env.`,
    );
    return;
  }
  try {
    const res = await fetch(
      `https://api.hubapi.com/crm/v3/objects/${objectType}/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${HUBSPOT_TOKEN}` },
      },
    );
    if (!res.ok && res.status !== 404) {
      console.warn(
        `[canary] archive returned ${res.status} for ${objectType} ${id}`,
      );
    }
  } catch (err) {
    console.warn(`[canary] archive threw for ${objectType} ${id}:`, err);
  }
}

export const test = base.extend<{ canary: CanaryState }>({
  canary: async ({}, use) => {
    const state: CanaryState = {};
    // eslint-disable-next-line react-hooks/rules-of-hooks -- Playwright fixture API; not a React hook.
    await use(state);

    // Teardown: archive the HubSpot contact and company best-effort. Runs
    // even when the scenario's assertions failed, so a verify-step
    // regression doesn't leak records into the CRM. HubSpot DELETE is a
    // soft archive and is idempotent (returns 204 against already-archived,
    // 404 if the record never persisted). Archive the contact first to
    // remove the association, then the company.
    if (state.contactId) {
      await archive("contacts", state.contactId);
    }
    if (state.companyId) {
      await archive("companies", state.companyId);
    }
  },
});
