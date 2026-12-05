/**
 * Contact form with Cloudflare Turnstile switched on (issue #93).
 *
 * TURNSTILE_SITE_KEY is read once at module load, so this file stubs the env
 * var and imports the page fresh. `window.turnstile` is a fake that, like the
 * real widget, writes its token into a hidden `cf-turnstile-response` input.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/hooks/use-toast", () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn(), dismiss: vi.fn(), toasts: [] }),
}));

const turnstile = {
  render: vi.fn((el: HTMLElement, _opts: { sitekey: string }) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "cf-turnstile-response";
    input.value = "tok-1";
    el.appendChild(input);
    return "widget-1";
  }),
  reset: vi.fn(),
  remove: vi.fn(),
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_TURNSTILE_SITE_KEY", "site-key-123");
  window.turnstile = turnstile;
  turnstile.render.mockClear();
  turnstile.reset.mockClear();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))),
  );
});

afterEach(() => {
  delete window.turnstile;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("<Contact /> with Turnstile", () => {
  it("renders the widget with the configured site key and sends its token", async () => {
    const { default: Index } = await import("./Index");
    const user = userEvent.setup();
    render(<Index />);

    await waitFor(() => expect(turnstile.render).toHaveBeenCalled());
    expect(turnstile.render.mock.calls[0][1]).toMatchObject({ sitekey: "site-key-123", action: "contact" });

    await user.type(screen.getByLabelText(/^first name/i), "Ada");
    await user.type(screen.getByLabelText(/^last name/i), "Lovelace");
    await user.type(screen.getByLabelText(/^email/i), "ada@analytical.engine");
    await user.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    const [, init] = vi.mocked(globalThis.fetch).mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({ turnstileToken: "tok-1" });
    // Single-use token: the widget is reset after the attempt.
    await waitFor(() => expect(turnstile.reset).toHaveBeenCalledWith("widget-1"));
  });
});

describe("<Contact /> when the Turnstile script fails to load", () => {
  it.each([
    ["the script fails to load", (el: HTMLScriptElement) => el.onerror?.(new Event("error"))],
    ["the script loads without the Turnstile API", (el: HTMLScriptElement) => el.onload?.(new Event("load"))],
  ])("retries loading the widget after a failed submission when %s", async (_case, failFirstLoad) => {
    // No window.turnstile: the component must inject the script tag.
    delete window.turnstile;
    const appended: HTMLScriptElement[] = [];
    const origAppend = document.head.appendChild.bind(document.head);
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      if (node instanceof HTMLScriptElement && node.src.includes("turnstile")) {
        appended.push(node);
        return node;
      }
      return origAppend(node);
    });
    // Without a token the server refuses the submission, so the form stays.
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "captcha_failed" }), { status: 403 }),
    );
    const { default: Index } = await import("./Index");
    const user = userEvent.setup();
    render(<Index />);

    await waitFor(() => expect(appended).toHaveLength(1));
    failFirstLoad(appended[0]); // first load fails

    await user.type(screen.getByLabelText(/^first name/i), "Ada");
    await user.type(screen.getByLabelText(/^last name/i), "Lovelace");
    await user.type(screen.getByLabelText(/^email/i), "ada@analytical.engine");
    await user.click(screen.getByRole("button", { name: /send message/i }));

    // The post-submit reset retries; this time the script loads and renders.
    await waitFor(() => expect(appended).toHaveLength(2));
    window.turnstile = turnstile;
    appended[1].onload?.(new Event("load"));
    await waitFor(() => expect(turnstile.render).toHaveBeenCalled());
  });
});
