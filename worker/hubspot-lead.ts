/**
 * Cloudflare Worker — receives lead form submissions from the homepage and
 * creates a HubSpot CRM contact via the v3 API.
 *
 * Deploy:
 *   1. `wrangler init` (or add this file to an existing Worker project)
 *   2. `wrangler secret put HUBSPOT_PRIVATE_APP_TOKEN`
 *      (create the token in HubSpot → Settings → Integrations → Private Apps,
 *       with scope `crm.objects.contacts.write`)
 *   3. Set ALLOWED_ORIGIN in wrangler.toml `[vars]` to your site origin
 *      (e.g. "https://jamesconsulting.com"). Use "*" for quick testing only.
 *   4. `wrangler deploy` — then point VITE_HUBSPOT_WORKER_URL at the Worker URL.
 *
 * Endpoint: POST /lead  { firstname, lastname, email, company?, message? }
 */

export interface Env {
  HUBSPOT_PRIVATE_APP_TOKEN: string;
  ALLOWED_ORIGIN: string;
}

interface LeadBody {
  firstname?: unknown;
  lastname?: unknown;
  email?: unknown;
  company?: unknown;
  message?: unknown;
}

const isNonEmptyString = (v: unknown, max = 1000): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;

const isEmail = (v: unknown): v is string =>
  typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 200;

function corsHeaders(origin: string): HeadersInit {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const allowed = env.ALLOWED_ORIGIN || "*";
    const headers = { ...corsHeaders(allowed), "Content-Type": "application/json" };

    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(allowed) });
    }
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
    }
    const url = new URL(req.url);
    if (url.pathname !== "/lead") {
      return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers });
    }

    let body: LeadBody;
    try {
      body = (await req.json()) as LeadBody;
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers });
    }

    const fieldErrors: Record<string, string> = {};
    if (!isNonEmptyString(body.firstname, 80)) fieldErrors.firstname = "First name is required";
    if (!isNonEmptyString(body.lastname, 80)) fieldErrors.lastname = "Last name is required";
    if (!isEmail(body.email)) fieldErrors.email = "Valid email is required";
    if (body.company !== undefined && body.company !== "" && !isNonEmptyString(body.company, 120))
      fieldErrors.company = "Invalid company";
    if (body.message !== undefined && body.message !== "" && !isNonEmptyString(body.message, 1000))
      fieldErrors.message = "Message too long";

    if (Object.keys(fieldErrors).length > 0) {
      return new Response(JSON.stringify({ error: "Validation failed", fieldErrors }), { status: 400, headers });
    }

    if (!env.HUBSPOT_PRIVATE_APP_TOKEN) {
      return new Response(JSON.stringify({ error: "Server misconfigured" }), { status: 500, headers });
    }

    const properties: Record<string, string> = {
      firstname: (body.firstname as string).trim(),
      lastname: (body.lastname as string).trim(),
      email: (body.email as string).trim(),
    };
    if (isNonEmptyString(body.company, 120)) properties.company = (body.company as string).trim();
    if (isNonEmptyString(body.message, 1000)) properties.message = (body.message as string).trim();

    // HubSpot CRM v3 — create contact
    // https://developers.hubspot.com/docs/api-reference/crm-contacts-v3/contacts
    const hsRes = await fetch("https://api.hubapi.com/crm/v3/objects/contacts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.HUBSPOT_PRIVATE_APP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ properties }),
    });

    if (hsRes.status === 409) {
      // Contact already exists — treat as success.
      return new Response(JSON.stringify({ ok: true, deduped: true }), { status: 200, headers });
    }
    if (!hsRes.ok) {
      const text = await hsRes.text();
      console.error("HubSpot error", hsRes.status, text);
      return new Response(JSON.stringify({ error: "Upstream error" }), { status: 502, headers });
    }

    const data = (await hsRes.json()) as { id?: string };
    return new Response(JSON.stringify({ ok: true, id: data.id }), { status: 200, headers });
  },
};