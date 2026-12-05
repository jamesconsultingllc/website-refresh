import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createBdd } from "playwright-bdd";
import { test } from "./fixtures";

const { Given, Then } = createBdd(test);

Given("the viewport is {int} CSS pixels wide", async ({ page }, width: number) => {
  await page.setViewportSize({ width, height: 844 });
});

Given("the home page is loaded", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

Given("the contact form is in view", async ({ page }) => {
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { name: /tell us about your project/i })).toBeVisible();
});

Then("the page has no axe-core violations at WCAG 2 A and AA", async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id}: ${v.help}\n  selector: ${n.target.join(" ")}\n  html: ${n.html}\n  ${n.failureSummary ?? ""}`),
  );
  expect(summary, summary.join("\n\n")).toEqual([]);
});

Then("the page does not scroll horizontally", async ({ page }) => {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `document is ${scrollWidth}px wide in a ${clientWidth}px viewport`).toBeLessThanOrEqual(clientWidth);
});
