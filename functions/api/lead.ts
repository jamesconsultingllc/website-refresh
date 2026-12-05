/**
 * Cloudflare Pages Function — receives lead-form submissions from the homepage
 * and creates a HubSpot CRM contact via the v3 API. Lives at the same origin
 * as the static site, so no CORS.
 *
 * Endpoint: POST /api/lead   { firstname, lastname, email, company?, message? }
 *
 * Company creation + contact↔company association is delegated to HubSpot's
 * built-in "Automatically create and associate companies with contacts"
 * setting (Settings → Objects → Companies → Automation). HubSpot derives the
 * company from the contact's email domain on the server side, which avoids
 * the race we used to hit when this function tried to create+associate
 * concurrently with HubSpot's own automation. Free-mail / personal-email
 * domains are excluded by HubSpot's automation, so we don't need a
 * client-side allowlist anymore.
 *
 * Required HubSpot scopes on the Service Key / Private App token:
 *   - crm.objects.contacts.write   (always)
 *
 * Per-environment secret:
 *   wrangler pages secret put HUBSPOT_PRIVATE_APP_TOKEN --project-name=jc-website
 */

interface Env {
  // Marked optional because the runtime treats absent/empty/whitespace-only
  // as "not configured" and returns `500 server_misconfigured` rather than
  // crashing. Tests pass `env: {}` (sometimes via type-cast) to exercise
  // that path; making the type optional reflects runtime reality and stops
  // future code from assuming the token is always a non-empty string.
  HUBSPOT_PRIVATE_APP_TOKEN?: string;
  // Optional shared secret for E2E tests against the deployed environment.
  // When the request carries `X-Test-Mode: <token>` matching this value AND
  // earlier checks have already passed (JSON parse + field validation +
  // HubSpot-token presence), the function skips the HubSpot fetch and
  // returns a synthetic 200. The header is NOT consulted before those
  // checks, so:
  //   - malformed JSON                    → 400 invalid_json (regardless of header)
  //   - field validation failure          → 400 validation_failed (regardless of header)
  //   - missing HUBSPOT_PRIVATE_APP_TOKEN → 500 server_misconfigured (regardless of header)
  // Only after both pass do we evaluate the header. This is intentional —
  // it forces the deployed E2E to exercise a fully-configured Pages function
  // with a fully-formed payload rather than silently passing on a 200.
  // Once we reach the test-mode branch, presence of the header (regardless
  // of value) is the opt-in signal: a present-but-mismatched/blank header
  // fails closed with `403 test_mode_rejected`. The path is disabled
  // entirely when this env var is unset OR set to an empty/whitespace-only
  // string (the value is trimmed and length-checked before any comparison
  // runs). Treat that as the safe default for production.
  E2E_TEST_MODE_TOKEN?: string;
}

interface LeadBody {
  firstname?: unknown;
  lastname?: unknown;
  email?: unknown;
  company?: unknown;
  message?: unknown;
}

// Strict, narrow validators. We deliberately avoid `any` and never spread
// untrusted input into HubSpot payloads (mass-assignment defense).
//
// IMPORTANT: length checks compare the TRIMMED string. `validateOptionalString`/
// `validateRequiredString` below also trim before measuring, and the place we
// build `properties` always writes `(value as string).trim()`. Comparing the
// untrimmed `v.length` here would let a value pass validation (trimmed length
// fits) and then be silently dropped by `isNonEmptyString` because the raw
// length exceeds `max` — a behavior change Copilot flagged in PR review.
const isNonEmptyString = (v: unknown, max = 1000): v is string => {
  if (typeof v !== "string") return false;
  const trimmed = v.trim();
  return trimmed.length > 0 && trimmed.length <= max;
};

const isEmail = (v: unknown): v is string => {
  if (typeof v !== "string") return false;
  const trimmed = v.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) && trimmed.length <= 200;
};

/**
 * Validate an OPTIONAL string field. Returns:
 *   "ok"        — field is absent / empty / whitespace-only (treat as not provided)
 *   "ok"        — field is a non-empty string within `max` characters
 *   "invalid"   — field is present but the wrong type (not a string)
 *   "too_long"  — field is a string that exceeds `max` characters (after trimming)
 */
function validateOptionalString(v: unknown, max: number): "ok" | "invalid" | "too_long" {
  if (v === undefined || v === null) return "ok";
  if (typeof v !== "string") return "invalid";
  const trimmed = v.trim();
  if (trimmed.length === 0) return "ok";
  if (trimmed.length > max) return "too_long";
  return "ok";
}

/**
 * Validate a REQUIRED string field. Returns:
 *   "ok"        — non-empty string within `max` characters
 *   "required"  — missing / null / empty / whitespace-only
 *   "invalid"   — present but the wrong type (not a string)
 *   "too_long"  — string that exceeds `max` characters (after trimming)
 */
function validateRequiredString(v: unknown, max: number): "ok" | "required" | "invalid" | "too_long" {
  if (v === undefined || v === null) return "required";
  if (typeof v !== "string") return "invalid";
  const trimmed = v.trim();
  if (trimmed.length === 0) return "required";
  if (trimmed.length > max) return "too_long";
  return "ok";
}

// Security response headers applied to every response.
function securityHeaders(): HeadersInit {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    "Cross-Origin-Resource-Policy": "same-site",
  };
}

const HUBSPOT_BASE = "https://api.hubapi.com";

/**
 * Per-call timeout for HubSpot requests. Without it a hung upstream holds the
 * visitor's request (and the Worker invocation) open until the platform kills
 * it. 8s comfortably covers HubSpot's normal latency.
 */
const HUBSPOT_TIMEOUT_MS = 8_000;

/** fetch() against HubSpot with a timeout signal attached. Rejects on network
 * failure or timeout (a DOMException named "TimeoutError"). */
const hubspotFetch = (url: string, init: RequestInit): Promise<Response> =>
  fetch(url, { ...init, signal: AbortSignal.timeout(HUBSPOT_TIMEOUT_MS) });

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...securityHeaders(), "Content-Type": "application/json" },
  });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: LeadBody;
  try {
    body = (await request.json()) as LeadBody;
  } catch {
    return json(400, { error: "invalid_json" });
  }
  // `null`, arrays and primitives are valid JSON but not a field object;
  // reading fields off them would throw (null) or silently fail validation
  // in confusing ways. Reject them the same as unparseable JSON.
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return json(400, { error: "invalid_json" });
  }

  // Stable, translation-friendly error codes. The UI maps these to localized
  // strings so the API stays language-neutral.
  //   required   — empty / missing
  //   invalid    — present but not a valid value (e.g. malformed email, wrong type)
  //   too_long   — exceeds the per-field length cap
  const fieldErrors: Record<string, string> = {};

  const firstnameResult = validateRequiredString(body.firstname, 80);
  if (firstnameResult !== "ok") fieldErrors.firstname = firstnameResult;
  const lastnameResult = validateRequiredString(body.lastname, 80);
  if (lastnameResult !== "ok") fieldErrors.lastname = lastnameResult;

  // Normalize email once: trim if it's a string, otherwise leave unchanged so
  // the type/empty checks below can correctly classify the failure.
  //   missing / null / empty / whitespace-only  -> "required"
  //   present but wrong type (e.g. number)      -> "invalid"
  //   present string but malformed              -> "invalid"
  const email = typeof body.email === "string" ? body.email.trim() : body.email;
  if (email === undefined || email === null || email === "") {
    fieldErrors.email = "required";
  } else if (typeof email !== "string") {
    fieldErrors.email = "invalid";
  } else if (!isEmail(email)) {
    fieldErrors.email = "invalid";
  }

  const companyResult = validateOptionalString(body.company, 120);
  if (companyResult !== "ok") fieldErrors.company = companyResult;
  const messageResult = validateOptionalString(body.message, 1000);
  if (messageResult !== "ok") fieldErrors.message = messageResult;

  if (Object.keys(fieldErrors).length > 0) {
    return json(400, { error: "validation_failed", fieldErrors });
  }

  // Fail closed if the HubSpot token isn't configured, BEFORE the test-mode
  // short-circuit. Otherwise a deployed env with a missing token would return
  // 200 to the test suite and ship green, while real submissions 500. Putting
  // the misconfiguration guard above test-mode forces the deployed E2E to
  // actually exercise a fully-configured Pages function. Treat empty / whitespace-
  // only values as missing (some secret stores let an unset secret materialise
  // as `""` rather than `undefined`, and a whitespace-padded token is not a
  // working token in HubSpot's API anyway).
  const hubspotToken =
    typeof env.HUBSPOT_PRIVATE_APP_TOKEN === "string" ? env.HUBSPOT_PRIVATE_APP_TOKEN.trim() : "";
  if (hubspotToken.length === 0) {
    return json(500, { error: "server_misconfigured" });
  }

  // E2E test-mode short-circuit. By the time control reaches here, three
  // earlier checks have already run and a 4xx/5xx may have already been
  // returned regardless of any X-Test-Mode header:
  //   1. JSON parse                          → 400 invalid_json
  //   2. Per-field validation (length/email)  → 400 validation_failed
  //   3. HUBSPOT_PRIVATE_APP_TOKEN presence   → 500 server_misconfigured
  // The decision table below applies ONLY after those three pass, so an
  // invalid payload from an E2E test gets the same 400 a real visitor would,
  // not a 200 (and not test_mode_rejected). After all three guards pass:
  //   - header absent       → normal flow (real HubSpot path)
  //   - header + match      → synthetic 200, no HubSpot side effects
  //   - header + mismatch   → 403 (fail closed; do NOT fall through to HubSpot)
  //   - header + no token   → 403 (server-side misconfig; fail closed)
  // Failing closed on mismatch is critical: secret drift between GH Actions
  // and Cloudflare Pages would otherwise let an intended-test-mode submission
  // create a real contact in HubSpot. Both sides are .trim()'d defensively
  // because secret stores can include trailing whitespace/newlines.
  const testModeTokenRaw = env.E2E_TEST_MODE_TOKEN;
  const rawIncomingHeader = request.headers.get("x-test-mode");
  if (rawIncomingHeader !== null) {
    // Header presence (even blank/whitespace) is the opt-in signal. We
    // intentionally do NOT use `.trim()` to detect presence — a header sent
    // as `X-Test-Mode: ` (empty/whitespace) must still fail closed rather
    // than fall through to the real HubSpot path.
    const incomingHeader = rawIncomingHeader.trim();
    const configured = typeof testModeTokenRaw === "string" ? testModeTokenRaw.trim() : "";
    if (configured.length === 0 || incomingHeader.length === 0 || incomingHeader !== configured) {
      // Generic message — don't leak whether the token is configured.
      return json(403, { error: "test_mode_rejected" });
    }
    return json(200, { ok: true, id: "test-mode", deduped: false, testMode: true });
  }

  // After validation passes, all required fields are guaranteed strings.
  const properties: Record<string, string> = {
    firstname: (body.firstname as string).trim(),
    lastname: (body.lastname as string).trim(),
    email: email as string,
  };
  if (isNonEmptyString(body.company, 120)) properties.company = (body.company as string).trim();
  if (isNonEmptyString(body.message, 1000)) properties.message = (body.message as string).trim();

  // HubSpot CRM v3 — create contact.
  // Design note: this endpoint intentionally CREATES only (and treats HubSpot's
  // 409 duplicate response as success). It is NOT an upsert. Because the function
  // is public and unauthenticated, upserting by email would let anyone overwrite
  // existing-contact fields just by knowing the email address.
  let hsRes: Response;
  try {
    hsRes = await hubspotFetch(`${HUBSPOT_BASE}/crm/v3/objects/contacts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${hubspotToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ properties }),
    });
  } catch (err) {
    // Network failure, DNS error or timeout: same generic 502 as an upstream
    // error response, so the client never sees a bare platform 500.
    console.error("HubSpot request failed", { reason: (err as Error)?.name ?? "unknown" });
    return json(502, { error: "upstream_error" });
  }

  let contactId: string | null = null;
  let deduped = false;

  if (hsRes.status === 409) {
    // Contact already exists. Recover the existing contact id from HubSpot's
    // error payload:
    //   { "message": "Contact already exists. Existing ID: 12345", ... }
    deduped = true;
    try {
      const errJson = (await hsRes.json()) as { message?: string };
      const match = /Existing ID:\s*(\d+)/.exec(errJson.message ?? "");
      contactId = match?.[1] ?? null;
    } catch {
      contactId = null;
    }
  } else if (!hsRes.ok) {
    console.error("HubSpot upstream error", { status: hsRes.status });
    return json(502, { error: "upstream_error" });
  } else {
    // The contact WAS created; an unparseable 2xx body only costs us the id
    // (and therefore the best-effort company link), not the submission.
    try {
      const data = (await hsRes.json()) as { id?: string };
      contactId = data.id ?? null;
    } catch {
      console.error("HubSpot 2xx response was not JSON", { status: hsRes.status });
      contactId = null;
    }
  }

  // Company creation + contact↔company association is handled server-side by
  // HubSpot's "Automatically create and associate companies with contacts"
  // setting (Settings → Objects → Companies → Automation). HubSpot derives the
  // company from the contact's email domain on its own, so we no longer need
  // crm.objects.companies.{read,write} scopes on this token — and we avoid
  // the race we used to hit when this function tried to create+associate
  // concurrently with HubSpot's automation.
  return json(200, { ok: true, id: contactId, deduped });
};
