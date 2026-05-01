/**
 * Playwright-BDD step definitions for ../contact-form.feature.
 *
 * These run against a real browser (via `npx vite preview`) and intercept /api/lead
 * with `page.route()` so we don't depend on a HubSpot token at E2E time.
 */
import { expect } from "@playwright/test";
import { createBdd } from "playwright-bdd";

const { Given, When, Then, Before } = createBdd();

// Tracks whether /api/lead was hit during a scenario. Reset per scenario via Before hook.
const calls: { url: string; method: string; postData: string | null; contentType: string | null }[] = [];

Before(async ({ page }) => {
  calls.length = 0;
  // Default: don't intercept anything. Each scenario opts in via a Given step.
  await page.unrouteAll({ behavior: "wait" }).catch(() => undefined);
});

Given("I am on the home page with the Contact section rendered", async ({ page }) => {
  await page.goto("/#contact");
  await expect(page.getByRole("heading", { name: /tell us about your project/i })).toBeVisible();
});

Given("the lead endpoint will return ok", async ({ page }) => {
  await page.route("**/api/lead", async (route) => {
    const req = route.request();
    calls.push({
      url: req.url(),
      method: req.method(),
      postData: req.postData(),
      contentType: await req.headerValue("content-type"),
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, id: "111", deduped: false, companyId: null }),
    });
  });
});

Given("the lead endpoint cannot be reached", async ({ page }) => {
  await page.route("**/api/lead", async (route) => {
    const req = route.request();
    calls.push({
      url: req.url(),
      method: req.method(),
      postData: null,
      contentType: await req.headerValue("content-type"),
    });
    await route.abort("failed");
  });
});

Given("the lead endpoint returns HTTP 500", async ({ page }) => {
  await page.route("**/api/lead", async (route) => {
    const req = route.request();
    calls.push({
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

Then("no network request is made", async () => {
  // Give the (intentional) submit handler a tick to no-op.
  await new Promise((r) => setTimeout(r, 100));
  expect(calls).toHaveLength(0);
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

Then('exactly one POST is sent to {string}', async ({}, urlSuffix: string) => {
  expect(calls.filter((c) => c.method === "POST" && c.url.endsWith(urlSuffix))).toHaveLength(1);
});

Then('the request Content-Type is {string}', async ({}, expectedContentType: string) => {
  expect(calls).toHaveLength(1);
  // Real header assertion — the body still needs to be valid JSON to back up the contract.
  const actual = calls[0].contentType ?? "";
  expect(actual.toLowerCase()).toContain(expectedContentType.toLowerCase());
  expect(() => JSON.parse(calls[0].postData ?? "")).not.toThrow();
});

Then("the form shows a success confirmation", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /message received/i })).toBeVisible({ timeout: 5_000 });
});

Then('a destructive toast mentions {string}', async ({ page }, supportEmail: string) => {
  await expect(page.getByText(new RegExp(supportEmail.replace(/\./g, "\\."), "i"))).toBeVisible({
    timeout: 5_000,
  });
});
