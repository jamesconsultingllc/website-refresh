import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { TURNSTILE_ACTION } from "@/lib/turnstile";

/**
 * Cloudflare Turnstile widget (issue #93). Renders only when a site key is
 * configured (VITE_TURNSTILE_SITE_KEY, see src/lib/turnstile.ts). Turnstile adds a hidden
 * `cf-turnstile-response` input to the enclosing form, which the submit
 * handler sends to /api/lead as `turnstileToken`.
 */

type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: { sitekey: string; action?: string; theme?: "auto" | "light" | "dark"; language?: string; size?: "flexible" | "normal" | "compact" },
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
    // On either failure, drop the cached promise so the next reset() or mount
    // loads the script again instead of reusing this rejection.
    const fail = (message: string) => {
      scriptPromise = null;
      reject(new Error(message));
    };
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail("turnstile missing"));
    script.onerror = () => fail("turnstile failed to load");
    document.head.appendChild(script);
  });
  return scriptPromise;
}

type WidgetSize = "flexible" | "compact";

/** "flexible" needs at least 300px; narrow phones (a 320px screen leaves
 * ~220px inside the form) get the 150px-wide compact widget. */
const sizeFor = (width: number): WidgetSize => (width >= 300 ? "flexible" : "compact");

export type TurnstileHandle = {
  /** Get a fresh token: each token is single-use, so reset after a submit. */
  reset: () => void;
};

export const Turnstile = forwardRef<TurnstileHandle, { siteKey: string }>(({ siteKey }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const mountRef = useRef<() => void>(() => {});

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
      } else {
        // The script failed to load (or render) earlier. Try again, so a
        // transient network error doesn't need a page reload to recover.
        mountRef.current();
      }
    },
  }));

  useEffect(() => {
    let cancelled = false;
    let api: TurnstileApi | null = null;
    let size: WidgetSize | null = null;

    const render = () => {
      if (!api || !containerRef.current) return;
      size = sizeFor(containerRef.current.clientWidth);
      widgetIdRef.current = api.render(containerRef.current, {
        sitekey: siteKey,
        action: TURNSTILE_ACTION,
        theme: "auto",
        language: "auto",
        size,
      });
    };

    const mount = () => {
      loadTurnstile()
        .then((loaded) => {
          if (cancelled || widgetIdRef.current) return;
          api = loaded;
          render();
        })
        .catch(() => {
          // The server rejects the submission without a token and the form
          // shows its normal error toast; the next reset() retries the load.
        });
    };
    mountRef.current = mount;
    mount();

    // The size is chosen from the container's width, which can change after
    // mount (a phone rotated from landscape to portrait). Re-render only when
    // the width crosses the flexible/compact threshold, so a "flexible"
    // widget never overflows a narrow form. Turnstile issues a new token.
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            const el = containerRef.current;
            if (!api || !el || !widgetIdRef.current || sizeFor(el.clientWidth) === size) return;
            api.remove(widgetIdRef.current);
            widgetIdRef.current = null;
            render();
          });
    if (containerRef.current) observer?.observe(containerRef.current);

    return () => {
      cancelled = true;
      observer?.disconnect();
      mountRef.current = () => {};
      if (widgetIdRef.current && window.turnstile) window.turnstile.remove(widgetIdRef.current);
      widgetIdRef.current = null;
    };
  }, [siteKey]);

  return <div ref={containerRef} className="min-h-[65px]" />;
});
Turnstile.displayName = "Turnstile";
