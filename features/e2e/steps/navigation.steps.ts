import { expect } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { test } from "./fixtures";

const { Given, When, Then } = createBdd(test);

Given("the viewport is {int} by {int} CSS pixels", async ({ page }, width: number, height: number) => {
  await page.setViewportSize({ width, height });
});

const menuButton = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: /^(open|close) menu$/i });
const mobileMenu = (page: import("@playwright/test").Page) => page.locator("#mobile-menu");

Then("the desktop navigation links are hidden", async ({ page }) => {
  // The desktop nav is display:none below md. Scope to the header: the hero
  // and footer have their own "Services" links.
  await expect(page.locator("header").getByRole("link", { name: /^services$/i })).toBeHidden();
});

When("the visitor opens the menu", async ({ page }) => {
  await menuButton(page).click();
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
});

Then("the menu shows the section links and the Get a quote button", async ({ page }) => {
  const menu = mobileMenu(page);
  await expect(menu).toBeVisible();
  for (const name of [/^services$/i, /^why choose us$/i, /^testimonials$/i, /^contact$/i, /^get a quote$/i]) {
    await expect(menu.getByRole("link", { name })).toBeVisible();
  }
});

When("the visitor chooses {string} from the menu", async ({ page }, name: string) => {
  await mobileMenu(page).getByRole("link", { name, exact: true }).click();
});

When("the visitor presses Escape", async ({ page }) => {
  await page.keyboard.press("Escape");
});

Then("the menu is closed", async ({ page }) => {
  await expect(mobileMenu(page)).toHaveCount(0);
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
});

Then("the Testimonials section is in view", async ({ page }) => {
  await expect(page).toHaveURL(/#testimonials$/);
  await expect(page.locator("#testimonials")).toBeInViewport();
});

Then("focus is on the menu button", async ({ page }) => {
  await expect(menuButton(page)).toBeFocused();
});

Then("there is no menu button", async ({ page }) => {
  await expect(menuButton(page)).toBeHidden();
});

Then(
  "the Get a quote button in the menu can be scrolled into view and is at least 44 pixels tall",
  async ({ page }) => {
    const cta = mobileMenu(page).getByRole("link", { name: /^get a quote$/i });
    await cta.scrollIntoViewIfNeeded();
    await expect(cta).toBeInViewport({ ratio: 1 });
    const box = await cta.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  },
);
