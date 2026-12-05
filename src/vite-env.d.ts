/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Cloudflare Turnstile site key. Unset: no widget is rendered. */
  readonly VITE_TURNSTILE_SITE_KEY?: string;
}
