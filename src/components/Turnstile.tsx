import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

/**
 * Cloudflare Turnstile widget (issue #93). Renders only when a site key is
 * configured (VITE_TURNSTILE_SITE_KEY, see src/lib/turnstile.ts). Turnstile adds a hidden
 * `cf-turnstile-response` input to the enclosing form, which the submit
 * handler sends to /api/lead as `turnstileToken`.
 */

type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: { sitekey: string; theme?: "auto" | "light" | "dark"; language?: string; size?: "flexible" | "normal" | "compact" },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    script.onerror = () => {
      scriptPromise = null; // allow a retry on the next mount
      reject(new Error("turnstile failed to load"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export type TurnstileHandle = {
  /** Get a fresh token: each token is single-use, so reset after a submit. */
  reset: () => void;
};

export const Turnstile = forwardRef<TurnstileHandle, { siteKey: string }>(({ siteKey }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widgetIdRef.current && window.turnstile) window.turnstile.reset(widgetIdRef.current);
    },
  }));

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        // "flexible" needs at least 300px; narrow phones (a 320px screen
        // leaves ~220px inside the form) get the 150px-wide compact widget.
        const size = containerRef.current.clientWidth >= 300 ? "flexible" : "compact";
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: siteKey,
          theme: "auto",
          language: "auto",
          size,
        });
      })
      .catch(() => {
        // The server rejects the submission without a token, and the form
        // shows its normal error toast; nothing more to do here.
      });
    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) window.turnstile.remove(widgetIdRef.current);
      widgetIdRef.current = null;
    };
  }, [siteKey]);

  return <div ref={containerRef} className="min-h-[65px]" />;
});
Turnstile.displayName = "Turnstile";
