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
  /**
   * Company id found through the contact's association list but not yet
   * confirmed (by a direct read) to carry the synthetic domain. Saved
   * before the confirming read so teardown can still clean it up if that
   * read fails, without falling back to eventually consistent search.
   */
  candidateCompanyId?: string;
  responseStatus?: number;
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

/**
 * Best-effort search for a HubSpot record by a unique property and return
 * its id. Used by teardown to recover ids when the scenario failed before
 * the verification steps captured them — otherwise a mid-scenario failure
 * (Playwright retry, a flaky HubSpot search, etc.) could leak the
 * synthetic contact/company into production CRM data.
 */
async function searchId(
  objectType: "contacts" | "companies",
  propertyName: "email" | "domain",
  value: string,
): Promise<string | undefined> {
  if (!HUBSPOT_TOKEN) return undefined;
  try {
    const res = await fetch(
      `https://api.hubapi.com/crm/v3/objects/${objectType}/search`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${HUBSPOT_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filterGroups: [
            {
              filters: [
                { propertyName, operator: "EQ", value: value.toLowerCase() },
              ],
            },
          ],
          properties: [propertyName],
          limit: 1,
        }),
      },
    );
    if (!res.ok) return undefined;
    const json = (await res.json()) as {
      results?: { id?: string }[];
    };
    return json.results?.[0]?.id;
  } catch {
    return undefined;
  }
}

/**
 * Direct (immediately consistent) read of a company's domain. Teardown
 * uses it to confirm an unverified candidate id really is the synthetic
 * canary company before archiving it.
 */
async function readCompanyDomain(id: string): Promise<string | undefined> {
  if (!HUBSPOT_TOKEN) return undefined;
  try {
    const res = await fetch(
      `https://api.hubapi.com/crm/v3/objects/companies/${encodeURIComponent(id)}?properties=domain`,
      { headers: { Authorization: `Bearer ${HUBSPOT_TOKEN}` } },
    );
    if (!res.ok) return undefined;
    const json = (await res.json()) as { properties?: { domain?: string } };
    return json.properties?.domain?.toLowerCase();
  } catch {
    return undefined;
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
    // 404 if the record never persisted).
    //
    // If the scenario failed BEFORE the verification steps captured ids
    // (form submission succeeded, but a later assertion or a Playwright
    // retry threw out of the steps that set contactId/companyId), fall
    // back to searching HubSpot by the unique synthetic email/domain we
    // know we used so the records still get cleaned up. The unique
    // identifiers are baked from RUN_ID + RUN_ATTEMPT + ms timestamp, so
    // the search can't false-positive on an unrelated record.
    let contactId = state.contactId;
    if (!contactId && state.email) {
      contactId = await searchId("contacts", "email", state.email);
    }
    let companyId = state.companyId;
    if (!companyId && state.candidateCompanyId && state.companyDomain) {
      // The step resolved an id but failed before confirming it. Confirm
      // its domain with a direct read; only archive on an exact match so a
      // wrong association can never archive a real company.
      const domain = await readCompanyDomain(state.candidateCompanyId);
      if (domain === state.companyDomain.toLowerCase()) {
        companyId = state.candidateCompanyId;
      }
    }
    if (!companyId && state.companyDomain) {
      companyId = await searchId("companies", "domain", state.companyDomain);
    }
    // Archive the contact first to remove the association, then the company.
    if (contactId) {
      await archive("contacts", contactId);
    }
    if (companyId) {
      await archive("companies", companyId);
    }
  },
});
