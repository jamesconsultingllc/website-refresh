/** Cloudflare Turnstile site key for this build. Empty: no widget. */
export const TURNSTILE_SITE_KEY: string = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "").trim();

/** Sent with the widget and checked by /api/lead (functions/api/lead.ts),
 * so a token issued for another form on the site is refused. */
export const TURNSTILE_ACTION = "contact";
