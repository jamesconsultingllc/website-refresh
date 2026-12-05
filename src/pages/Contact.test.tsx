/**
 * Behavior tests for the Contact form on the home page.
 *
 * Renders <Index /> (the form is internal to it), exercises Zod validation,
 * the fetch path to /api/lead, and the success / failure UX. The toast
 * system is mocked so we can assert against its calls without rendering
 * the portal.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Index from "./Index";

const toastMock = vi.fn();
vi.mock("@/hooks/use-toast", () => ({
  toast: (...args: unknown[]) => toastMock(...args),
  useToast: () => ({ toast: toastMock, dismiss: vi.fn(), toasts: [] }),
}));

const fillRequired = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText(/^first name/i), "Ada");
  await user.type(screen.getByLabelText(/^last name/i), "Lovelace");
  await user.type(screen.getByLabelText(/^email/i), "ada@analytical.engine");
};

beforeEach(() => {
  toastMock.mockClear();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("<Contact /> form", () => {
  it("blocks submission and surfaces field errors when required fields are missing (no fetch)", async () => {
    const user = userEvent.setup();
    render(<Index />);

    await user.click(screen.getByRole("button", { name: /send message/i }));

    expect(await screen.findByText(/first name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/last name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid email/i)).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("flags invalid email format and does not call the API", async () => {
    const user = userEvent.setup();
    render(<Index />);

    await user.type(screen.getByLabelText(/^first name/i), "Ada");
    await user.type(screen.getByLabelText(/^last name/i), "Lovelace");
    await user.type(screen.getByLabelText(/^email/i), "not-an-email");

    await user.click(screen.getByRole("button", { name: /send message/i }));

    expect(await screen.findByText(/enter a valid email/i)).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("wires aria-invalid + aria-describedby on the failing field for screen readers", async () => {
    const user = userEvent.setup();
    render(<Index />);
    await user.type(screen.getByLabelText(/^first name/i), "Ada");
    await user.type(screen.getByLabelText(/^last name/i), "Lovelace");
    await user.type(screen.getByLabelText(/^email/i), "bad");
    await user.click(screen.getByRole("button", { name: /send message/i }));

    const emailInput = await screen.findByLabelText(/^email/i);
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(emailInput.getAttribute("aria-describedby")).toBe("email-error");

    const errorNode = screen.getByText(/enter a valid email/i);
    expect(errorNode).toHaveAttribute("id", "email-error");
    expect(errorNode).toHaveAttribute("role", "alert");
  });

  it("submits valid data to /api/lead and shows the success state", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<Index />);
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/lead");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    const body = JSON.parse(init.body as string) as Record<string, string>;
    expect(body).toMatchObject({
      firstname: "Ada",
      lastname: "Lovelace",
      email: "ada@analytical.engine",
    });

    expect(await screen.findByText(/message received/i)).toBeInTheDocument();
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: expect.stringMatching(/thanks/i) }),
    );
  });

  it("shows the destructive 'try again or email support@jamesconsulting.biz' toast on network failure", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<Index />);
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    const lastCall = toastMock.mock.calls.at(-1)?.[0] as { title: string; description: string; variant?: string };
    expect(lastCall.title).toMatch(/couldn't send/i);
    expect(lastCall.description).toContain("support@jamesconsulting.biz");
    expect(lastCall.variant).toBe("destructive");

    // Stays on the form, not the success state.
    expect(screen.queryByText(/message received/i)).not.toBeInTheDocument();
  });

  it("also shows the destructive toast when the server returns a non-2xx (e.g. 500)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "server_misconfigured" }), { status: 500 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<Index />);
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    const lastCall = toastMock.mock.calls.at(-1)?.[0] as { variant?: string };
    expect(lastCall.variant).toBe("destructive");
  });
});

describe("<Contact /> without a Turnstile site key", () => {
  it("renders no widget and sends no turnstileToken", async () => {
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    const user = userEvent.setup();
    render(<Index />);
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: /send message/i }));
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    const [, init] = vi.mocked(globalThis.fetch).mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).not.toHaveProperty("turnstileToken");
    expect(document.querySelector('[name="cf-turnstile-response"]')).toBeNull();
  });
});
