/**
 * Playwright-BDD test fixture for the live HubSpot canary suite.
 *
 * Per-scenario state (`canary`) holds the synthetic email, the captured
 * `/api/lead` response, and the HubSpot contact id created by that
 * submission. The fixture's teardown phase (after `await use(...)` returns)
 * archives the contact via the HubSpot REST API as a best-effort cleanup
 * so the CRM doesn't accumulate canary noise — including when the test
 * fails partway through, since Playwright always runs fixture teardown.
 *
 * The fixture is intentionally separate from `features/e2e/steps/fixtures.ts`
 * because the canary's response capture, route-injection contract, and
 * HubSpot-cleanup lifetime differ from the user-journey suite.
 */
import { test as base } from "playwright-bdd";

export type CanaryState = {
  email?: string;
  contactId?: string;
  responseStatus?: number;
  responseBody?: { ok?: boolean; id?: string; testMode?: boolean } | null;
};

const HUBSPOT_TOKEN = process.env.HUBSPOT_PRIVATE_APP_TOKEN?.trim();

export const test = base.extend<{ canary: CanaryState }>({
  canary: async ({}, use) => {
    const state: CanaryState = {};
    // eslint-disable-next-line react-hooks/rules-of-hooks -- Playwright fixture API; not a React hook.
    await use(state);

    // Teardown: archive the HubSpot contact best-effort. Runs even when the
    // scenario's assertions failed, so a verify-step regression doesn't
    // leak a contact into the CRM. HubSpot DELETE is a soft archive and is
    // idempotent (returns 204 against an already-archived contact, 404 if
    // the contact never persisted).
    if (!state.contactId) {
      return;
    }
    if (!HUBSPOT_TOKEN) {
      console.warn(
        `[canary] cleanup skipped for contact ${state.contactId}: ` +
          `HUBSPOT_PRIVATE_APP_TOKEN not set in process env.`,
      );
      return;
    }
    try {
      const res = await fetch(
        `https://api.hubapi.com/crm/v3/objects/contacts/${encodeURIComponent(state.contactId)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${HUBSPOT_TOKEN}` },
        },
      );
      if (!res.ok && res.status !== 404) {
        console.warn(
          `[canary] archive returned ${res.status} for contact ${state.contactId}`,
        );
      }
    } catch (err) {
      console.warn(
        `[canary] archive threw for contact ${state.contactId}:`,
        err,
      );
    }
  },
});
