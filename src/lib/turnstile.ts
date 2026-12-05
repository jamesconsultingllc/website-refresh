/** Cloudflare Turnstile site key for this build. Empty: no widget. */
export const TURNSTILE_SITE_KEY: string = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "").trim();
