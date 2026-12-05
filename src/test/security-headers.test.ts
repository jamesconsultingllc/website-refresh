import { describe, expect, it } from "vitest";
import headersFile from "../../public/_headers?raw";

/**
 * Guards public/_headers (issue #94): Cloudflare Pages serves these on every
 * static response, and a typo there fails silently in production.
 */
function headersForAllPaths(): Map<string, string> {
  const headers = new Map<string, string>();
  let inAllPaths = false;
  for (const line of headersFile.split(/\r?\n/)) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      inAllPaths = line.trim() === "/*";
      continue;
    }
    if (!inAllPaths) continue;
    const idx = line.indexOf(":");
    headers.set(line.slice(0, idx).trim().toLowerCase(), line.slice(idx + 1).trim());
  }
  return headers;
}

const directives = (csp: string) =>
  new Map(
    csp
      .split(";")
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const [name, ...values] = d.split(/\s+/);
        return [name, values] as const;
      }),
  );

describe("public/_headers", () => {
  const headers = headersForAllPaths();

  it("sets the baseline hardening headers on every path", () => {
    expect(headers.get("strict-transport-security")).toMatch(/max-age=\d{7,}/);
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("permissions-policy")).toContain("camera=()");
  });

  it("ships a CSP that blocks framing, plugins and base-tag hijacking", () => {
    const csp =
      headers.get("content-security-policy") ?? headers.get("content-security-policy-report-only");
    expect(csp, "a CSP header (enforcing or report-only)").toBeTruthy();
    const d = directives(csp!);
    expect(d.get("default-src")).toEqual(["'self'"]);
    expect(d.get("frame-ancestors")).toEqual(["'none'"]);
    expect(d.get("object-src")).toEqual(["'none'"]);
    expect(d.get("base-uri")).toEqual(["'self'"]);
    // Inline script would defeat the policy; the page has none that executes.
    expect(d.get("script-src")).not.toContain("'unsafe-inline'");
    expect(d.get("script-src")).not.toContain("'unsafe-eval'");
    // The fonts and HubSpot loader the page actually uses must be allowed.
    expect(d.get("style-src")).toContain("https://fonts.googleapis.com");
    expect(d.get("font-src")).toContain("https://fonts.gstatic.com");
    expect(d.get("script-src")).toContain("https://*.hs-scripts.com");
    // Cloudflare Turnstile on the contact form (#93).
    expect(d.get("script-src")).toContain("https://challenges.cloudflare.com");
    expect(d.get("frame-src")).toContain("https://challenges.cloudflare.com");
  });
});
