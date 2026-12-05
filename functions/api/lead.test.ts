/**
 * Tests for the Pages Function at functions/api/lead.ts.
 *
 * Strategy: stub globalThis.fetch (HubSpot calls go through fetch), build a
 * minimal Request + Env, and call onRequestPost directly. We assert HTTP
 * status, JSON shape, security headers, and that the body sent to HubSpot
 * is restricted to the allowlist (no spread of arbitrary user input).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onRequestPost } from "./lead";

type AnyPagesFn = (ctx: { request: Request; env: { HUBSPOT_PRIVATE_APP_TOKEN: string } }) => Promise<Response>;
const handler = onRequestPost as unknown as AnyPagesFn;

const mkReq = (body: unknown, init: RequestInit = {}) =>
  new Request("https://example.test/api/lead", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
    ...init,
  });

const VALID = {
  firstname: "Ada",
  lastname: "Lovelace",
  email: "ada@analytical.engine",
  company: "Analytical Engine Co",
  message: "Looking for help with mechanical computation.",
};

// Minimal HubSpot mock: a queue of responses to return for sequential fetch calls.
let fetchMock: ReturnType<typeof vi.fn>;

function queue(...responses: Array<Partial<Response> & { _json?: unknown }>) {
  for (const r of responses) {
    fetchMock.mockImplementationOnce(() => {
      const status = r.status ?? 200;
      // 204/304 (and 1xx) cannot legally have a body in the Response constructor.
      const body = status === 204 || status === 304 ? null : JSON.stringify(r._json ?? {});
      return Promise.resolve(new Response(body, { status, headers: { "Content-Type": "application/json" } }));
    });
  }
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/lead — security headers", () => {
  it("applies hardening headers on every response (success and error paths)", async () => {
    queue({ status: 201, _json: { id: "999" } });
    const okRes = await handler({ request: mkReq({ ...VALID, company: undefined }), env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" } });
    const errRes = await handler({ request: mkReq({}), env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" } });

    for (const res of [okRes, errRes]) {
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(res.headers.get("Cross-Origin-Resource-Policy")).toBe("same-site");
      expect(res.headers.get("Content-Type")).toMatch(/application\/json/);
    }
  });
});

describe("POST /api/lead — request validation", () => {
  it("rejects malformed JSON with 400 + invalid_json code", async () => {
    const res = await handler({
      request: mkReq("not-json{"),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_json" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects missing required fields with 400 + fieldErrors map of codes", async () => {
    const res = await handler({
      request: mkReq({}),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string; fieldErrors: Record<string, string> };
    expect(body.error).toBe("validation_failed");
    // fieldErrors values are stable codes the UI translates: required | invalid | too_long.
    expect(body.fieldErrors).toEqual({
      firstname: "required",
      lastname: "required",
      email: "required",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid email shape with code 'invalid'", async () => {
    const res = await handler({
      request: mkReq({ ...VALID, email: "not-an-email" }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { fieldErrors: Record<string, string> };
    expect(body.fieldErrors.email).toBe("invalid");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a non-string email (wrong type) with code 'invalid'", async () => {
    const res = await handler({
      request: mkReq({ ...VALID, email: 123 }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { fieldErrors: Record<string, string> };
    expect(body.fieldErrors.email).toBe("invalid");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats a whitespace-only optional field as not provided (no fieldError)", async () => {
    queue({ status: 201, _json: { id: "111" } });
    const res = await handler({
      request: mkReq({ ...VALID, company: "   ", message: "\t\n " }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(200);
    // Only the contact create — no company link (company was treated as empty).
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sent = JSON.parse(init.body as string) as { properties: Record<string, unknown> };
    expect(sent.properties).not.toHaveProperty("company");
    expect(sent.properties).not.toHaveProperty("message");
  });

  it("rejects a non-string optional field with code 'invalid' (not 'too_long')", async () => {
    const res = await handler({
      request: mkReq({ ...VALID, company: 12345 }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string; fieldErrors: Record<string, string> };
    expect(body.error).toBe("validation_failed");
    expect(body.fieldErrors.company).toBe("invalid");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an over-length optional field with code 'too_long'", async () => {
    const res = await handler({
      request: mkReq({ ...VALID, company: "x".repeat(121) }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { fieldErrors: Record<string, string> };
    expect(body.fieldErrors.company).toBe("too_long");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a non-string required field with code 'invalid' (not 'required')", async () => {
    const res = await handler({
      request: mkReq({ ...VALID, firstname: 12345 }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { fieldErrors: Record<string, string> };
    expect(body.fieldErrors.firstname).toBe("invalid");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an over-length required field with code 'too_long' (not 'required')", async () => {
    const res = await handler({
      request: mkReq({ ...VALID, lastname: "x".repeat(81) }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { fieldErrors: Record<string, string> };
    expect(body.fieldErrors.lastname).toBe("too_long");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts a whitespace-padded valid email and forwards the trimmed value to HubSpot", async () => {
    queue({ status: 201, _json: { id: "111" } });
    const res = await handler({
      request: mkReq({ ...VALID, email: "  ada@analytical.engine\t\n", company: undefined }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sent = JSON.parse(init.body as string) as { properties: { email: string } };
    expect(sent.properties.email).toBe("ada@analytical.engine");
  });

  // Regression: the optional-field validators trim before measuring length, but
  // the `isNonEmptyString` guard used when BUILDING the HubSpot payload also
  // needs to compare trimmed length. Otherwise a value with surrounding
  // whitespace whose trimmed length fits would pass validation and then be
  // silently dropped from `properties`.
  it("does not silently drop optional fields whose untrimmed length exceeds the cap but trimmed length fits", async () => {
    queue(
      { status: 201, _json: { id: "111" } },                  // POST contacts
      { status: 200, _json: { results: [] } },                // companies search
      { status: 201, _json: { id: "222" } },                  // POST companies
      { status: 204 },                                        // PUT v4 association
    );
    // 119 trimmed chars (within cap=120) but 121 raw chars including whitespace.
    const padded = "  " + "x".repeat(119);
    const res = await handler({
      request: mkReq({ ...VALID, company: padded }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });
    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sent = JSON.parse(init.body as string) as { properties: Record<string, string> };
    expect(sent.properties.company).toBe("x".repeat(119));
  });
});

describe("POST /api/lead — server configuration", () => {
  it("returns 500 + server_misconfigured when the HubSpot token is missing", async () => {
    const res = await handler({
      request: mkReq(VALID),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "" },
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "server_misconfigured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats a whitespace-only HubSpot token as missing (500 + server_misconfigured)", async () => {
    const res = await handler({
      request: mkReq(VALID),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "   \n" },
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "server_misconfigured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("trims whitespace-padded HubSpot tokens before sending to HubSpot", async () => {
    queue({ status: 201, _json: { id: "999" } });
    const res = await handler({
      request: mkReq({ ...VALID, company: undefined }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "  padded-tkn\n" },
    });
    expect(res.status).toBe(200);
    const authHeader = (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(authHeader.Authorization).toBe("Bearer padded-tkn");
  });
});

describe("POST /api/lead — happy path", () => {
  it("creates a contact and returns only ok=true, no record ids (HubSpot auto-creates+associates the company server-side)", async () => {
    queue({ status: 201, _json: { id: "111" } });

    const res = await handler({
      request: mkReq(VALID),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "tkn" },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    // Exactly ONE upstream call — the contact create. No /companies/search,
    // /companies POST, or v4 association PUT: HubSpot's built-in
    // "Automatically create and associate companies" automation owns that.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [contactsUrl, contactsInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(contactsUrl).toBe("https://api.hubapi.com/crm/v3/objects/contacts");
    expect(contactsInit.method).toBe("POST");
    expect((contactsInit.headers as Record<string, string>).Authorization).toBe("Bearer tkn");
    const contactPayload = JSON.parse(contactsInit.body as string) as { properties: Record<string, unknown> };
    expect(Object.keys(contactPayload.properties).sort()).toEqual([
      "company",
      "email",
      "firstname",
      "lastname",
      "message",
    ]);
  });

  it("ignores attacker-controlled extra fields (no spread of input into HubSpot properties)", async () => {
    queue({ status: 201, _json: { id: "111" } });

    const res = await handler({
      request: mkReq({
        ...VALID,
        company: undefined,
        // Hostile extras attempting to inject into HubSpot:
        hs_lead_status: "OPEN_DEAL",
        lifecyclestage: "customer",
        owner: "attacker@evil.test",
        __proto__: { admin: true },
      }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });

    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sent = JSON.parse(init.body as string) as { properties: Record<string, unknown> };
    // Allowlist: ONLY the explicit known-safe fields are forwarded. Hostile extras
    // (hs_lead_status, lifecyclestage, owner, __proto__) must not appear.
    expect(Object.keys(sent.properties).sort()).toEqual(["email", "firstname", "lastname", "message"]);
    expect(sent.properties).not.toHaveProperty("hs_lead_status");
    expect(sent.properties).not.toHaveProperty("lifecyclestage");
    expect(sent.properties).not.toHaveProperty("owner");
    expect(sent.properties).not.toHaveProperty("admin");
  });
});

describe("POST /api/lead — HubSpot duplicate handling (409)", () => {
  it("answers 409 exactly like a new contact: same body, no existing id, no further calls", async () => {
    queue(
      {
        status: 409,
        _json: {
          status: "error",
          message: "Contact already exists. Existing ID: 7654321",
          category: "CONFLICT",
        },
      },
    );

    const res = await handler({
      request: mkReq({ ...VALID, company: undefined }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });

    expect(res.status).toBe(200);
    const raw = await res.text();
    // Identical to the new-contact response, so the endpoint can't be used
    // to check whether an email is already in the CRM.
    expect(JSON.parse(raw)).toEqual({ ok: true });
    expect(raw).not.toContain("7654321");
    // Create-only: the existing record is never touched.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/lead — HubSpot upstream errors", () => {
  it("returns 502 + generic message when HubSpot returns a non-409 error and does NOT echo upstream payload", async () => {
    queue({
      status: 500,
      _json: {
        status: "error",
        // HubSpot often echoes input back into error messages -- this MUST NOT
        // make it through to our response.
        message: "Internal failure for ada@analytical.engine",
        category: "INTERNAL_ERROR",
      },
    });

    const res = await handler({
      request: mkReq({ ...VALID, company: undefined }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });

    expect(res.status).toBe(502);
    const body = await res.text();
    expect(body).toBe(JSON.stringify({ error: "upstream_error" }));
    expect(body).not.toContain("ada@analytical.engine");
    expect(body).not.toContain("Internal failure");
  });
});

describe("POST /api/lead — company creation/association is server-side", () => {
  it("does NOT make any /companies/* or v4 /associations/* calls (HubSpot's automation handles it)", async () => {
    queue({ status: 201, _json: { id: "111" } });

    const res = await handler({
      request: mkReq(VALID),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    // The function MUST NOT call any company-side HubSpot endpoints —
    // we delegate that entirely to HubSpot's "Automatically create and
    // associate companies with contacts" automation. Catching a
    // regression here protects against silently re-introducing the race
    // that produced duplicate companies in the canary suite.
    const urls = fetchMock.mock.calls.map((c) => (c as [string])[0]);
    expect(urls.some((u) => u.includes("/companies"))).toBe(false);
    expect(urls.some((u) => u.includes("/associations/"))).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/lead — malformed-but-valid JSON bodies", () => {
  // `null`, arrays and primitives all parse as JSON but are not an object of
  // fields. They must be rejected like malformed JSON, not crash the handler
  // with a TypeError (which would surface as a bare 500 without our headers).
  for (const raw of ["null", "[]", "42", '"text"', "true"]) {
    it(`rejects a JSON body of ${raw} with 400 + invalid_json`, async () => {
      const res = await handler({ request: mkReq(raw), env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" } });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid_json" });
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(fetchMock).not.toHaveBeenCalled();
    });
  }
});

describe("POST /api/lead — HubSpot transport failures", () => {
  it("returns 502 + upstream_error (with security headers) when the contact-create fetch rejects", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));

    const res = await handler({
      request: mkReq({ ...VALID, company: undefined }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "upstream_error" });
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("returns 502 + upstream_error when the contact-create call times out", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("The operation timed out.", "TimeoutError"));

    const res = await handler({
      request: mkReq({ ...VALID, company: undefined }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "upstream_error" });
  });

  it("passes an abort signal to every HubSpot call so a hung upstream can't hold the request open", async () => {
    queue({ status: 201, _json: { id: "111" } });

    await handler({ request: mkReq(VALID), env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" } });

    expect(fetchMock).toHaveBeenCalled();
    for (const [, init] of fetchMock.mock.calls as Array<[string, RequestInit]>) {
      expect(init.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it("still returns 200 when HubSpot accepts the contact but the 2xx body is not JSON", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>ok</html>", { status: 201 }));

    const res = await handler({
      request: mkReq({ ...VALID, company: undefined }),
      env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe("POST /api/lead — request gating (issue #93)", () => {
  const env = { HUBSPOT_PRIVATE_APP_TOKEN: "t" };

  it("rejects a cross-site Origin with 403 before reading the body", async () => {
    const res = await handler({
      request: mkReq(VALID, {
        headers: { "Content-Type": "application/json", Origin: "https://evil.test" },
      }),
      env,
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "forbidden_origin" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts a same-origin request", async () => {
    queue({ status: 201, _json: { id: "1" } });
    const res = await handler({
      request: mkReq(VALID, {
        headers: { "Content-Type": "application/json", Origin: "https://example.test" },
      }),
      env,
    });
    expect(res.status).toBe(200);
  });

  it.each([
    ["text/plain", "text/plain;charset=UTF-8"],
    ["form-encoded", "application/x-www-form-urlencoded"],
    ["multipart", "multipart/form-data; boundary=x"],
  ])("rejects a %s body with 415 (no CORS-preflight bypass)", async (_label, type) => {
    const res = await handler({
      request: mkReq(VALID, { headers: { "Content-Type": type } }),
      env,
    });
    expect(res.status).toBe(415);
    expect(await res.json()).toEqual({ error: "unsupported_media_type" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts application/json with a charset parameter", async () => {
    queue({ status: 201, _json: { id: "1" } });
    const res = await handler({
      request: mkReq(VALID, { headers: { "Content-Type": "application/json; charset=utf-8" } }),
      env,
    });
    expect(res.status).toBe(200);
  });

  it("rejects a body over 16 KB with 413", async () => {
    const res = await handler({
      request: mkReq({ ...VALID, padding: "x".repeat(17 * 1024) }),
      env,
    });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "payload_too_large" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops reading a chunked body as soon as it passes 16 KB", async () => {
    let pulls = 0;
    const chunk = new TextEncoder().encode("x".repeat(4096));
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls++;
        controller.enqueue(chunk); // endless: only the cap stops it
      },
    });
    const req = new Request("https://example.test/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
      // @ts-expect-error -- `duplex` is required for streaming bodies in Node.
      duplex: "half",
    });
    const res = await handler({ request: req, env });
    expect(res.status).toBe(413);
    expect(pulls).toBeLessThan(10);
  });

  it("answers a body stream error with 400 instead of throwing", async () => {
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error("client went away"));
      },
    });
    const req = new Request("https://example.test/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
      // @ts-expect-error -- `duplex` is required for streaming bodies in Node.
      duplex: "half",
    });
    const res = await handler({ request: req, env });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_json" });
  });

  it("rejects an oversized body even when Content-Length understates it", async () => {
    const res = await handler({
      request: mkReq(
        { ...VALID, padding: "x".repeat(17 * 1024) },
        { headers: { "Content-Type": "application/json", "Content-Length": "10" } },
      ),
      env,
    });
    expect(res.status).toBe(413);
  });
});

describe("POST /api/lead — Turnstile (issue #93)", () => {
  const env = { HUBSPOT_PRIVATE_APP_TOKEN: "t", TURNSTILE_SECRET_KEY: "ts-secret" };
  const siteverify = (success: boolean, extra: Record<string, unknown> = {}) => ({
    status: 200,
    _json: { success, action: "contact", hostname: "example.test", ...extra },
  });

  it("is not enforced when TURNSTILE_SECRET_KEY is unset", async () => {
    queue({ status: 201, _json: { id: "1" } });
    const res = await handler({ request: mkReq(VALID), env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" } });
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a submission without a token, without calling siteverify or HubSpot", async () => {
    const res = await handler({ request: mkReq(VALID), env });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "captcha_failed" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("verifies the token with siteverify and then creates the contact", async () => {
    queue(siteverify(true), { status: 201, _json: { id: "1" } });
    const res = await handler({
      request: mkReq(
        { ...VALID, turnstileToken: "tok" },
        { headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.9" } },
      ),
      env,
    });
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    const form = init.body as FormData;
    expect(form.get("secret")).toBe("ts-secret");
    expect(form.get("response")).toBe("tok");
    expect(form.get("remoteip")).toBe("203.0.113.9");
    // The token is never forwarded to HubSpot.
    const [, hsInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(hsInit.body as string).properties).not.toHaveProperty("turnstileToken");
  });

  it("rejects a token siteverify refuses", async () => {
    queue(siteverify(false));
    const res = await handler({ request: mkReq({ ...VALID, turnstileToken: "bad" }), env });
    expect(res.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["issued for another action", { action: "signup" }],
    ["with no action", { action: undefined }],
    ["solved on another hostname", { hostname: "evil.example" }],
    ["with no hostname", { hostname: undefined }],
  ])("rejects a token %s", async (_label, extra) => {
    queue(siteverify(true, extra));
    const res = await handler({ request: mkReq({ ...VALID, turnstileToken: "tok" }), env });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "captcha_failed" });
    expect(fetchMock).toHaveBeenCalledTimes(1); // HubSpot never called
  });

  it("accepts a hostname listed in TURNSTILE_HOSTNAMES", async () => {
    queue(siteverify(true, { hostname: "www.example.com" }), { status: 201, _json: { id: "1" } });
    const res = await handler({
      request: mkReq({ ...VALID, turnstileToken: "tok" }),
      env: { ...env, TURNSTILE_HOSTNAMES: "example.com, WWW.example.com" },
    });
    expect(res.status).toBe(200);
  });

  it("does not accept the request's own hostname when TURNSTILE_HOSTNAMES is set", async () => {
    queue(siteverify(true));
    const res = await handler({
      request: mkReq({ ...VALID, turnstileToken: "tok" }),
      env: { ...env, TURNSTILE_HOSTNAMES: "www.example.com" },
    });
    expect(res.status).toBe(403);
  });

  it("fails closed when siteverify is unreachable", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("network"));
    const res = await handler({ request: mkReq({ ...VALID, turnstileToken: "tok" }), env });
    expect(res.status).toBe(403);
  });

  it("lets the canary skip Turnstile with a matching X-Canary-Auth header", async () => {
    queue({ status: 201, _json: { id: "1" } });
    const res = await handler({
      request: mkReq(VALID, { headers: { "Content-Type": "application/json", "X-Canary-Auth": "c-tok" } }),
      env: { ...env, CANARY_BYPASS_TOKEN: "c-tok" },
    });
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain("api.hubapi.com");
  });

  it.each([
    ["a wrong canary header", { CANARY_BYPASS_TOKEN: "c-tok" }, "nope"],
    ["a canary header when no bypass token is configured", {}, "c-tok"],
    ["a blank canary header against a blank bypass token", { CANARY_BYPASS_TOKEN: " " }, " "],
  ])("still requires Turnstile with %s", async (_label, extraEnv, header) => {
    const res = await handler({
      request: mkReq(VALID, { headers: { "Content-Type": "application/json", "X-Canary-Auth": header } }),
      env: { ...env, ...extraEnv },
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "captcha_failed" });
  });
});
