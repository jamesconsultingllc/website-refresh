/**
 * Behavior tests for sections of the home page that are NOT the contact form.
 *
 * Contact form behavior lives in Contact.test.tsx. These tests cover the
 * static marketing content: services list (including the new AI Customization
 * service), trust bar, and the testimonials grid ported from the legacy
 * jc-ui-web site. They guard against:
 *
 *   - Silent removal of a service from SERVICE_KEYS
 *   - Translation key drift (missing en/common.json entries render the key
 *     name verbatim, so we assert on translated copy)
 *   - Testimonials losing their semantic structure (figure/blockquote/figcaption)
 *   - Photos losing alt text (a11y regression)
 *   - Section ordering bugs that would break in-page anchor navigation
 *   - Nav menu losing the testimonials link
 *   - The mobile menu losing its disclosure semantics (issue #95)
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import Index from "./Index";

vi.mock("@/hooks/use-toast", () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn(), dismiss: vi.fn(), toasts: [] }),
}));

describe("Index page — services", () => {
  it("renders all six service cards in expected order", () => {
    render(<Index />);
    const section = document.querySelector("#services");
    expect(section).not.toBeNull();
    const headings = within(section as HTMLElement).getAllByRole("heading", { level: 3 });
    const titles = headings.map((h) => h.textContent?.trim());
    expect(titles).toEqual([
      "Custom Software",
      "Integrations",
      "Security & Audits",
      "Design & UX",
      "AI Customization",
      "Strategy",
    ]);
  });

  it("AI Customization card describes its standards-based positioning", () => {
    render(<Index />);
    const heading = screen.getByRole("heading", { level: 3, name: /ai customization/i });
    const card = heading.closest("article") ?? heading.parentElement;
    expect(card).not.toBeNull();
    expect((card as HTMLElement).textContent).toMatch(/standards-based/i);
  });
});

describe("Index page — testimonials", () => {
  it("renders three testimonial figures with figure/blockquote/figcaption semantics", () => {
    render(<Index />);
    const section = document.querySelector("#testimonials");
    expect(section).not.toBeNull();
    const figures = (section as HTMLElement).querySelectorAll("figure");
    expect(figures).toHaveLength(3);
    figures.forEach((fig) => {
      expect(fig.querySelector("blockquote")).not.toBeNull();
      expect(fig.querySelector("figcaption")).not.toBeNull();
    });
  });

  it("includes Mark Murray, Christine James, and António Jesus with their roles and quotes", () => {
    render(<Index />);
    const section = document.querySelector("#testimonials") as HTMLElement;

    expect(within(section).getByText("Mark Murray")).toBeInTheDocument();
    expect(within(section).getByText(/arlington isd/i)).toBeInTheDocument();
    expect(within(section).getByText(/online registration for the school district/i)).toBeInTheDocument();

    expect(within(section).getByText("Christine James")).toBeInTheDocument();
    expect(within(section).getByText(/divine generation daycare/i)).toBeInTheDocument();
    expect(within(section).getByText(/smoothness of the process/i)).toBeInTheDocument();

    expect(within(section).getByText("António Jesus")).toBeInTheDocument();
    expect(within(section).getByText(/technical project manager/i)).toBeInTheDocument();
    expect(within(section).getByText(/regular developer/i)).toBeInTheDocument();
  });

  it("each testimonial photo has an interpolated alt text containing the person's name", () => {
    render(<Index />);
    const section = document.querySelector("#testimonials") as HTMLElement;
    const imgs = within(section).getAllByRole("img");
    expect(imgs).toHaveLength(3);
    const alts = imgs.map((img) => img.getAttribute("alt"));
    expect(alts).toEqual(
      expect.arrayContaining([
        "Mark Murray portrait",
        "Christine James portrait",
        "António Jesus portrait",
      ]),
    );
  });

  it("testimonial photos use lazy loading to defer below-the-fold network", () => {
    render(<Index />);
    const section = document.querySelector("#testimonials") as HTMLElement;
    const imgs = within(section).getAllByRole("img");
    imgs.forEach((img) => {
      expect(img.getAttribute("loading")).toBe("lazy");
    });
  });
});

describe("Index page — mobile menu", () => {
  const toggle = () => screen.getByRole("button", { name: /^(open|close) menu$/i });

  it("starts closed, with a disclosure button that controls the menu", () => {
    render(<Index />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveAttribute("aria-controls", "mobile-menu");
    expect(toggle()).toHaveAccessibleName("Open menu");
    expect(document.getElementById("mobile-menu")).toBeNull();
  });

  it("opens to show every section link and the Get a quote CTA", () => {
    render(<Index />);
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(toggle()).toHaveAccessibleName("Close menu");
    const menu = document.getElementById("mobile-menu")!;
    expect(menu).not.toBeNull();
    const links = within(menu).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "#services",
      "#trust",
      "#testimonials",
      "#contact",
      "#contact",
    ]);
    expect(within(menu).getByRole("link", { name: /get a quote/i })).toBeInTheDocument();
  });

  it("closes when a link is chosen", () => {
    render(<Index />);
    fireEvent.click(toggle());
    fireEvent.click(within(document.getElementById("mobile-menu")!).getByRole("link", { name: /^services$/i }));
    expect(document.getElementById("mobile-menu")).toBeNull();
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Escape and returns focus to the toggle", () => {
    render(<Index />);
    fireEvent.click(toggle());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.getElementById("mobile-menu")).toBeNull();
    expect(toggle()).toHaveFocus();
  });
});

describe("Index page — navigation", () => {
  it("nav exposes a Testimonials link pointing at #testimonials", () => {
    render(<Index />);
    // The mobile menu is only rendered while open, so with it closed there
    // is exactly one "Testimonials" link (the desktop nav's).
    const links = screen.getAllByRole("link", { name: /^testimonials$/i });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "#testimonials");
  });

  it("renders sections in the order Services → Trust → Testimonials → Contact", () => {
    render(<Index />);
    const main = screen.getByRole("main");
    const ids = Array.from(main.querySelectorAll("section[id]")).map((s) => s.id);
    // Hero (#top) is also inside main; only assert the relative order of the
    // sections under test rather than the full list, so adding a future
    // section between (e.g.) trust and testimonials doesn't fail this test.
    const idx = (id: string) => ids.indexOf(id);
    expect(idx("services")).toBeGreaterThan(-1);
    expect(idx("trust")).toBeGreaterThan(idx("services"));
    expect(idx("testimonials")).toBeGreaterThan(idx("trust"));
    expect(idx("contact")).toBeGreaterThan(idx("testimonials"));
  });
});
