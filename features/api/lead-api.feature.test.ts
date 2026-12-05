/**
 * BDD step bindings for ./lead-api.feature.
 *
 * These scenarios exercise the same Cloudflare Pages Function as `functions/api/lead.test.ts`,
 * but at a "user story" level of abstraction. The unit test file remains the source of truth
 * for low-level edge cases (header values, JSON parse errors, individual field validation);
 * this BDD layer documents the *behaviour* we promise to the business in plain language.
 */
import { expect, vi } from "vitest";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { onRequestPost } from "../../functions/api/lead";

type Env = {
  HUBSPOT_PRIVATE_APP_TOKEN?: string;
  E2E_TEST_MODE_TOKEN?: string;
  TURNSTILE_SECRET_KEY?: string;
};
type Ctx = { env: Env; request: Request };
type Handler = (ctx: Ctx) => Promise<Response>;
const handler = onRequestPost as unknown as Handler;

const VALID = {
  firstname: "Ada",
  lastname: "Lovelace",
  email: "ada@analytical.engine",
  company: "Analytical Engine Co",
  message: "Please call me about a transformation engagement.",
};

const mkReq = (body: unknown): Request =>
  new Request("https://example.test/api/lead", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://example.test" },
    body: JSON.stringify(body),
  });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let fetchMock: any;
function queue(...responses: Array<{ status?: number; _json?: unknown; _text?: string }>) {
  for (const r of responses) {
    fetchMock.mockImplementationOnce(() => {
      const status = r.status ?? 200;
      const body =
        status === 204 || status === 304
          ? null
          : r._text !== undefined
            ? r._text
            : JSON.stringify(r._json ?? {});
      return Promise.resolve(
        new Response(body, { status, headers: { "Content-Type": "application/json" } }),
      );
    });
  }
}

const feature = await loadFeature("./features/api/lead-api.feature");

describeFeature(feature, ({ Rule, BeforeEachScenario, AfterEachScenario }) => {
  BeforeEachScenario(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  AfterEachScenario(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  Rule("The endpoint is hardened against trivial attacks", ({ RuleScenario }) => {
    RuleScenario(
      "Successful submissions still carry the same security headers as errors",
      ({ Given, When, Then, And }) => {
        let res: Response;
        Given('HubSpot is configured and will accept the contact with id {string}', (_ctx, id: string) => {
          queue({ status: 201, _json: { id } });
        });
        When("a visitor submits a valid lead", async () => {
          // Strip company so the test stays focused on security-header
          // behavior: VALID.company would trigger linkContactToCompany() and
          // require additional HubSpot mock responses (search/create/associate).
          res = await handler({ request: mkReq({ ...VALID, company: undefined }), env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" } });
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And("the response sets the hardened security headers", () => {
          expect(res.headers.get("x-content-type-options")).toBe("nosniff");
          expect(res.headers.get("referrer-policy")).toBe("no-referrer");
          expect(res.headers.get("cache-control")).toBe("no-store");
          expect(res.headers.get("cross-origin-resource-policy")).toBe("same-site");
        });
      },
    );

    RuleScenario(
      "An attacker tries to inject privileged HubSpot fields",
      ({ Given, When, Then, And }) => {
        let sentProperties: Record<string, unknown> = {};
        Given('HubSpot is configured and will accept the contact with id {string}', (_ctx, id: string) => {
          queue({ status: 201, _json: { id } });
        });
        When("a visitor submits a lead enriched with hostile extra fields", async () => {
          const hostile = {
            ...VALID,
            company: undefined,
            hs_lead_status: "OPEN_DEAL",
            lifecyclestage: "customer",
            owner: "attacker@evil.test",
            __proto__: { admin: true },
          };
          await handler({ request: mkReq(hostile), env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" } });
          const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
          sentProperties = (JSON.parse(init.body as string) as { properties: Record<string, unknown> }).properties;
        });
        Then("the body forwarded to HubSpot only contains the allow-listed properties", () => {
          expect(Object.keys(sentProperties).sort()).toEqual([
            "email",
            "firstname",
            "lastname",
            "message",
          ]);
        });
        And("the forwarded body must not contain any hostile fields", () => {
          expect(sentProperties).not.toHaveProperty("hs_lead_status");
          expect(sentProperties).not.toHaveProperty("lifecyclestage");
          expect(sentProperties).not.toHaveProperty("owner");
          expect(sentProperties).not.toHaveProperty("admin");
        });
      },
    );
  });

  Rule("Real prospects are captured exactly once", ({ RuleScenario }) => {
    RuleScenario(
      "A new prospect with a corporate email is captured (HubSpot auto-creates and associates the company)",
      ({ Given, And, When, Then }) => {
        let res: Response;
        let body: unknown;

        Given('HubSpot is configured and will accept the contact with id {string}', (_ctx, id: string) => {
          queue({ status: 201, _json: { id } });
        });
        When("a visitor submits a valid lead with a corporate email and company name", async () => {
          res = await handler({
            request: mkReq(VALID),
            env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
          });
          body = (await res.json()) as typeof body;
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And("the JSON body is exactly an ok acknowledgement", () => {
          expect(body).toEqual({ ok: true });
        });
        And("the API never calls any HubSpot /companies or /associations endpoints", () => {
          // Company creation + contact↔company association is delegated to
          // HubSpot's "Automatically create and associate companies" automation,
          // so this Pages Function MUST NOT call those endpoints itself.
          // Catching a regression here protects against re-introducing the
          // race that produced duplicate companies in the canary suite.
          const urls = fetchMock.mock.calls.map((c: [string]) => c[0] as string);
          expect(urls.some((u: string) => u.includes("/companies"))).toBe(false);
          expect(urls.some((u: string) => u.includes("/associations/"))).toBe(false);
          expect(fetchMock).toHaveBeenCalledTimes(1);
        });
      },
    );

    RuleScenario(
      "A returning prospect gets the same response as a new one, so the API can't be used to check who is in the CRM",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let body: unknown;
        let raw: string;

        Given('HubSpot is configured and will reject the contact as a duplicate of id {string}', (_ctx, id: string) => {
          queue({
            status: 409,
            _json: { message: `Contact already exists. Existing ID: ${id}` },
          });
        });
        When("a visitor re-submits the same lead", async () => {
          res = await handler({
            request: mkReq({ ...VALID, company: undefined }),
            env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
          });
          raw = await res.text();
          body = JSON.parse(raw);
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And("the JSON body is exactly an ok acknowledgement", () => {
          expect(body).toEqual({ ok: true });
        });
        And('the response body must not contain the existing contact id {string}', (_ctx, id: string) => {
          expect(raw).not.toContain(id);
        });
        And("the existing contact is not modified", () => {
          // Only the single create attempt; no PATCH/upsert/association call
          // against the record HubSpot reported as existing.
          expect(fetchMock).toHaveBeenCalledTimes(1);
          const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
          expect(init.method).toBe("POST");
        });
      },
    );
  });

  Rule("Failures degrade gracefully without leaking PII", ({ RuleScenario }) => {
    RuleScenario(
      "HubSpot errors don't leak upstream payloads to the browser",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let text: string;

        Given("HubSpot is configured and will fail with 500 echoing the visitor's email", () => {
          queue({
            status: 500,
            _text: JSON.stringify({
              message: `Validation failed for properties: email=${VALID.email}`,
              correlationId: "abc-123",
            }),
          });
        });
        When("a visitor submits a valid lead", async () => {
          res = await handler({ request: mkReq(VALID), env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" } });
          text = await res.text();
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And("the response body must not contain the visitor's email address", () => {
          expect(text).not.toContain(VALID.email);
        });
      },
    );

    RuleScenario(
      "A misconfigured server fails closed with a generic message",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let body: { error?: string };

        Given("the HubSpot token secret is missing", () => {
          // No token in env passed at the When step.
        });
        When("a visitor submits a valid lead", async () => {
          res = await handler({ request: mkReq(VALID), env: {} });
          body = (await res.json()) as { error?: string };
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And('the JSON error message is {string}', (_ctx, msg: string) => {
          expect(body.error).toBe(msg);
        });
        And("no outbound HubSpot call is made", () => {
          expect(fetchMock).not.toHaveBeenCalled();
        });
      },
    );
  });

  Rule("E2E test-mode short-circuits HubSpot without polluting the CRM", ({ RuleScenario }) => {
    const TEST_TOKEN = "test-mode-secret-xyz";

    const mkReqWithHeader = (body: unknown, header?: string): Request =>
      new Request("https://example.test/api/lead", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://example.test",
          ...(header !== undefined ? { "x-test-mode": header } : {}),
        },
        body: JSON.stringify(body),
      });

    RuleScenario(
      "A request carrying the matching X-Test-Mode header skips HubSpot entirely",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let body: { ok: boolean; testMode?: boolean };
        let env: Env;

        Given("the server is configured with an E2E test-mode token", () => {
          env = { HUBSPOT_PRIVATE_APP_TOKEN: "t", E2E_TEST_MODE_TOKEN: TEST_TOKEN };
        });
        When("a visitor submits a valid lead with the matching X-Test-Mode header", async () => {
          res = await handler({ request: mkReqWithHeader(VALID, TEST_TOKEN), env });
          body = (await res.json()) as typeof body;
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And("the JSON body reports testMode as true", () => {
          expect(body.testMode).toBe(true);
        });
        And("no outbound HubSpot call is made", () => {
          expect(fetchMock).not.toHaveBeenCalled();
        });
      },
    );

    RuleScenario(
      "A request with a wrong X-Test-Mode token is rejected",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let body: { error?: string };
        let env: Env;

        Given("the server is configured with an E2E test-mode token", () => {
          env = { HUBSPOT_PRIVATE_APP_TOKEN: "t", E2E_TEST_MODE_TOKEN: TEST_TOKEN };
        });
        When("a visitor submits a valid lead with a non-matching X-Test-Mode header", async () => {
          res = await handler({ request: mkReqWithHeader(VALID, "wrong-token"), env });
          body = (await res.json()) as { error?: string };
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And('the JSON body reports the error as {string}', (_ctx, msg: string) => {
          expect(body.error).toBe(msg);
        });
        And("no outbound HubSpot call is made", () => {
          expect(fetchMock).not.toHaveBeenCalled();
        });
      },
    );

    RuleScenario(
      "When no E2E test-mode token is configured any X-Test-Mode header is rejected",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let body: { error?: string };
        let env: Env;

        Given("the server has no E2E test-mode token configured", () => {
          env = { HUBSPOT_PRIVATE_APP_TOKEN: "t" };
        });
        When("a visitor submits a valid lead with any X-Test-Mode header", async () => {
          res = await handler({ request: mkReqWithHeader(VALID, "anything"), env });
          body = (await res.json()) as { error?: string };
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And('the JSON body reports the error as {string}', (_ctx, msg: string) => {
          expect(body.error).toBe(msg);
        });
        And("no outbound HubSpot call is made", () => {
          expect(fetchMock).not.toHaveBeenCalled();
        });
      },
    );

    RuleScenario(
      "A blank X-Test-Mode header is rejected",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let body: { error?: string };
        let env: Env;

        Given("the server is configured with an E2E test-mode token", () => {
          env = { HUBSPOT_PRIVATE_APP_TOKEN: "t", E2E_TEST_MODE_TOKEN: TEST_TOKEN };
        });
        When("a visitor submits a valid lead with a blank X-Test-Mode header", async () => {
          // Header present but blank/whitespace-only must NOT fall through
          // to the real HubSpot path. Presence is the opt-in; mismatch fails closed.
          res = await handler({ request: mkReqWithHeader(VALID, "   "), env });
          body = (await res.json()) as { error?: string };
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And('the JSON body reports the error as {string}', (_ctx, msg: string) => {
          expect(body.error).toBe(msg);
        });
        And("no outbound HubSpot call is made", () => {
          expect(fetchMock).not.toHaveBeenCalled();
        });
      },
    );

    RuleScenario(
      "Test-mode submissions still enforce input validation",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let env: Env;

        Given("the server is configured with an E2E test-mode token", () => {
          env = { HUBSPOT_PRIVATE_APP_TOKEN: "t", E2E_TEST_MODE_TOKEN: TEST_TOKEN };
        });
        When("a visitor submits an invalid lead with the matching X-Test-Mode header", async () => {
          // Empty firstname → fails required-string validation BEFORE the
          // test-mode short-circuit fires. Header alone must not bypass validation.
          res = await handler({
            request: mkReqWithHeader({ ...VALID, firstname: "" }, TEST_TOKEN),
            env,
          });
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And("no outbound HubSpot call is made", () => {
          expect(fetchMock).not.toHaveBeenCalled();
        });
      },
    );

    RuleScenario(
      "Test-mode does NOT bypass missing HubSpot token (fail closed)",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let body: { error?: string };
        let env: Env;

        Given("the server is configured with an E2E test-mode token but no HubSpot token", () => {
          // Test-mode short-circuit must run AFTER the misconfiguration guard,
          // so a missing HubSpot token still produces 500 even when a valid
          // X-Test-Mode header is present. Otherwise CI could go green against
          // a deployed env where real submissions would 500.
          env = { E2E_TEST_MODE_TOKEN: TEST_TOKEN };
        });
        When("a visitor submits a valid lead with the matching X-Test-Mode header", async () => {
          res = await handler({ request: mkReqWithHeader(VALID, TEST_TOKEN), env });
          body = (await res.json()) as typeof body;
        });
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And("the JSON body reports the error as {string}", (_ctx, expected: string) => {
          expect(body.error).toBe(expected);
        });
        And("no outbound HubSpot call is made", () => {
          expect(fetchMock).not.toHaveBeenCalled();
        });
      },
    );

    RuleScenario(
      "Whitespace-padded tokens still match via defensive trim on both sides",
      ({ Given, When, Then, And }) => {
        let res: Response;
        let body: { ok: boolean; testMode?: boolean };
        let env: Env;

        Given("the server is configured with an E2E test-mode token surrounded by whitespace", () => {
          // Secret stores (Cloudflare Pages, GitHub Actions) sometimes save
          // values with trailing newlines. The handler must .trim() both
          // sides so a slightly-mangled secret doesn't silently route real
          // submissions through to HubSpot.
          env = { HUBSPOT_PRIVATE_APP_TOKEN: "t", E2E_TEST_MODE_TOKEN: `\n  ${TEST_TOKEN}  \n` };
        });
        When(
          "a visitor submits a valid lead with the matching X-Test-Mode header surrounded by whitespace",
          async () => {
            res = await handler({ request: mkReqWithHeader(VALID, `  ${TEST_TOKEN}  `), env });
            body = (await res.json()) as typeof body;
          },
        );
        Then("the response status is {int}", (_ctx, status: number) => {
          expect(res.status).toBe(status);
        });
        And("the JSON body reports testMode as true", () => {
          expect(body.testMode).toBe(true);
        });
        And("no outbound HubSpot call is made", () => {
          expect(fetchMock).not.toHaveBeenCalled();
        });
      },
    );
  });
  Rule("Abuse is refused before it reaches HubSpot", ({ RuleScenario }) => {
    const post = (body: string, headers: Record<string, string>): Request =>
      new Request("https://example.test/api/lead", { method: "POST", headers, body });

    RuleScenario("Another website can't submit the form for its visitors", ({ Given, When, Then, And }) => {
      let res: Response;
      Given("HubSpot is configured", () => {});
      When("a lead is posted from the origin {string}", async (_ctx, origin: string) => {
        res = await handler({
          request: post(JSON.stringify(VALID), { "content-type": "application/json", origin }),
          env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
        });
      });
      Then("the response status is {int}", (_ctx, status: number) => {
        expect(res.status).toBe(status);
      });
      And("the JSON body reports the error as {string}", async (_ctx, code: string) => {
        expect(await res.clone().json()).toEqual({ error: code });
      });
      And("no outbound HubSpot call is made", () => {
        expect(fetchMock).not.toHaveBeenCalled();
      });
    });

    RuleScenario("A plain-text form post can't sneak past the CORS preflight", ({ Given, When, Then, And }) => {
      let res: Response;
      Given("HubSpot is configured", () => {});
      When("a lead is posted as {string}", async (_ctx, type: string) => {
        res = await handler({
          request: post(JSON.stringify(VALID), { "content-type": type, origin: "https://example.test" }),
          env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
        });
      });
      Then("the response status is {int}", (_ctx, status: number) => {
        expect(res.status).toBe(status);
      });
      And("the JSON body reports the error as {string}", async (_ctx, code: string) => {
        expect(await res.clone().json()).toEqual({ error: code });
      });
      And("no outbound HubSpot call is made", () => {
        expect(fetchMock).not.toHaveBeenCalled();
      });
    });

    RuleScenario("An oversized body is refused", ({ Given, When, Then, And }) => {
      let res: Response;
      Given("HubSpot is configured", () => {});
      When("a lead larger than 16 KB is posted", async () => {
        res = await handler({
          request: mkReq({ ...VALID, message: "x".repeat(17 * 1024) }),
          env: { HUBSPOT_PRIVATE_APP_TOKEN: "t" },
        });
      });
      Then("the response status is {int}", (_ctx, status: number) => {
        expect(res.status).toBe(status);
      });
      And("the JSON body reports the error as {string}", async (_ctx, code: string) => {
        expect(await res.clone().json()).toEqual({ error: code });
      });
      And("no outbound HubSpot call is made", () => {
        expect(fetchMock).not.toHaveBeenCalled();
      });
    });

    RuleScenario(
      "With Turnstile on, a submission without a passed challenge is refused",
      ({ Given, When, Then, And }) => {
        let res: Response;
        Given("HubSpot and Turnstile are configured", () => {});
        When("a visitor submits a valid lead without a Turnstile token", async () => {
          res = await handler({
            request: mkReq(VALID),
            env: { HUBSPOT_PRIVATE_APP_TOKEN: "t", TURNSTILE_SECRET_KEY: "s" },
          });
        });
        Then("the response status is {int}", (_ctx, status: number) => {
        expect(res.status).toBe(status);
      });
      And("the JSON body reports the error as {string}", async (_ctx, code: string) => {
        expect(await res.clone().json()).toEqual({ error: code });
      });
      And("no outbound HubSpot call is made", () => {
        expect(fetchMock).not.toHaveBeenCalled();
      });
      },
    );

    RuleScenario("With Turnstile on, a verified visitor is captured", ({ Given, And, When, Then }) => {
      let res: Response;
      Given("HubSpot and Turnstile are configured", () => {});
      And("Turnstile will accept the token and HubSpot will accept the contact", () => {
        queue(
          { status: 200, _json: { success: true, action: "contact", hostname: "example.test" } },
          { status: 201, _json: { id: "1" } },
        );
      });
      When("a visitor submits a valid lead with a Turnstile token", async () => {
        res = await handler({
          request: mkReq({ ...VALID, turnstileToken: "tok" }),
          env: { HUBSPOT_PRIVATE_APP_TOKEN: "t", TURNSTILE_SECRET_KEY: "s" },
        });
      });
      Then("the response status is {int}", (_ctx, status: number) => {
        expect(res.status).toBe(status);
      });
      And("the token was checked with Cloudflare before HubSpot was called", () => {
        const urls = fetchMock.mock.calls.map((c: [string]) => c[0]);
        expect(urls[0]).toContain("challenges.cloudflare.com/turnstile");
        expect(urls[1]).toContain("api.hubapi.com");
      });
    });
  });
});
