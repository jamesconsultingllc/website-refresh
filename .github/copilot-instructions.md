# Copilot instructions — website-refresh

Single-page marketing site for James Consulting, originally scaffolded by Lovable. Vite + React 18 + TypeScript + Tailwind + shadcn/ui, plus a small standalone Cloudflare Worker that forwards lead-form submissions to HubSpot.

## Commands

- `npm run dev` — Vite dev server on `http://localhost:8080` (host `::`, HMR overlay disabled).
- `npm run build` / `npm run build:dev` — production / development-mode build.
- `npm run lint` — ESLint (flat config, `eslint.config.js`). `@typescript-eslint/no-unused-vars` is intentionally off.
- `npm test` — Vitest (jsdom) one-shot. `npm run test:watch` for watch mode.
- Run a single test: `npx vitest run src/path/to/file.test.tsx` or `npx vitest run -t "test name"`.
- `bun.lockb` is committed alongside `package-lock.json`; npm is the primary toolchain but bun works too.

## TypeScript / lint quirks

`tsconfig.json` deliberately loosens strictness: `strictNullChecks: false`, `noImplicitAny: false`, `noUnusedLocals/Parameters: false`, `allowJs: true`. Don't tighten these without a reason — existing code relies on the looser settings. The `@/*` path alias maps to `src/*` (mirrored in `vite.config.ts` and `vitest.config.ts`).

## Architecture

- Entry: `src/main.tsx` → `src/App.tsx`. `App.tsx` wires `QueryClientProvider`, `TooltipProvider`, both toaster variants (`@/components/ui/toaster` and `@/components/ui/sonner`), then `BrowserRouter` with two routes: `/` → `pages/Index.tsx`, `*` → `pages/NotFound.tsx`. New routes go **above** the catch-all `*` route.
- `src/components/ui/` is shadcn/ui — generated via the shadcn CLI per `components.json` (style `default`, base color `slate`, CSS variables, alias `@/components/ui`). Treat these files as generated: regenerate with `npx shadcn@latest add <component>` rather than hand-editing where possible.
- Page sections live directly in `src/components/` (e.g. `NavLink.tsx`); they compose primitives from `components/ui`.
- `src/lib/utils.ts` exports `cn()` (clsx + tailwind-merge). Use it for all conditional className composition.
- `src/hooks/` holds shared hooks (`use-mobile`, `use-toast`). The toast hook is the bridge to the shadcn `Toaster`; Sonner is available in parallel for simpler notifications.
- Vite config dedupes `react`, `react-dom`, `react/jsx-runtime`, `react/jsx-dev-runtime`, `@tanstack/react-query`, `@tanstack/query-core` — preserve these if you touch the resolve config (Lovable's preview environment hoists deps oddly without it). `lovable-tagger` runs only in development mode; don't remove it (Lovable depends on it for component selection in their editor).

## Styling system

Tailwind config (`tailwind.config.ts`) drives a custom design system on top of shadcn defaults:

- Brand palette is exposed as CSS variables consumed via `hsl(var(--token))`. Custom scales: `steel.{700..950}`, `technical-red` (with `.glow` variant), plus the standard shadcn semantic tokens (`primary`, `secondary`, `muted`, `accent`, `card`, `popover`, `sidebar.*`).
- Fonts: `font-sans` = Plus Jakarta Sans, `font-mono` = IBM Plex Mono.
- Custom shadows (`shadow-red`, `shadow-soft`) and `bg-gradient-soft` are wired to CSS variables defined in `src/index.css` — change tokens there, not in the Tailwind config.
- Dark mode is class-based (`darkMode: ["class"]`) and `next-themes` is installed; prefer toggling via the theme provider rather than ad-hoc `dark:` variants tied to system preference.

## Worker (`worker/hubspot-lead.ts`)

Standalone Cloudflare Worker, **not** bundled by Vite. Endpoint `POST /lead` validates `{ firstname, lastname, email, company?, message? }`, then creates a HubSpot CRM v3 contact (`POST https://api.hubapi.com/crm/v3/objects/contacts`). Required bindings: secret `HUBSPOT_PRIVATE_APP_TOKEN` (scope `crm.objects.contacts.write`) and var `ALLOWED_ORIGIN`. HubSpot `409` (duplicate contact) is mapped to `200 { ok: true, deduped: true }`. The frontend reaches it via `VITE_HUBSPOT_WORKER_URL`. There is no `wrangler.toml` checked in — deploy steps are in the file's header comment.

When changing contact-creation logic or adding new HubSpot calls, consult the HubSpot API reference: https://developers.hubspot.com/docs/api-reference/latest/overview (Contacts: https://developers.hubspot.com/docs/api-reference/crm-contacts-v3/contacts). Keep authentication via the private-app bearer token and stay on v3 unless the reference indicates otherwise.

**Do not switch this endpoint to `POST /crm/v3/objects/contacts/batch/upsert` (or any upsert keyed by `email`).** The worker is public and unauthenticated, so upsert-by-email would let any caller overwrite arbitrary fields on an existing HubSpot contact by submitting that contact's email. The current create-only flow with `409 → { ok: true, deduped: true }` is the deliberate secure default. If a future change genuinely needs upsert semantics, gate it first (e.g. Cloudflare Turnstile verification, an authenticated origin signature, or moving the call behind a server-side authenticated path).

## Branching (Git Flow)

This repo follows **Git Flow**:

- `main` — production. Only release/hotfix merges land here.
- `develop` — integration branch; default base for new work.
- `feature/<short-kebab-name>` — branched from `develop`, merged back into `develop` via PR.
- `release/<version>` — branched from `develop` when preparing a release; merged into both `main` and `develop`.
- `hotfix/<short-kebab-name>` — branched from `main` for urgent production fixes; merged into both `main` and `develop`.

Never commit directly to `main` or `develop`. Never start a feature off `main`.

## Tests

Vitest in jsdom with `@testing-library/jest-dom` and `globals: true` (no need to import `describe`/`it`/`expect`). `src/test/setup.ts` polyfills `window.matchMedia`. Test files: `src/**/*.{test,spec}.{ts,tsx}`. The worker is currently untested.

## Non-negotiable cross-cutting standards

**Every change — frontend or worker — must satisfy these. Treat them like type errors: don't merge if violated.**

### Security (OWASP)

- **Never call HubSpot, or any 3rd-party API requiring a secret, from the browser.** Secrets live only as Cloudflare Worker secrets (`wrangler secret put …`) or `.dev.vars` locally. No `VITE_*` env var ever holds a credential — `VITE_*` is bundled into client code.
- **Validate twice.** Client-side validation is UX; the worker re-validates every field with explicit length caps, type checks, and an allowlist of accepted property names before forwarding to HubSpot. Never spread user input into HubSpot `properties` (`{ ...body }`) — copy known fields one by one.
- **CORS is an allowlist, never `*` in production.** `ALLOWED_ORIGIN` must be the exact site origin. Always respond to `OPTIONS` and set `Vary: Origin`.
- **Security response headers on every worker response** (including errors): `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `Cross-Origin-Resource-Policy: same-site`. Frontend HTML must keep `<html lang>` set and avoid protocol-relative (`//host/...`) script/asset URLs — always `https://`.
- **No PII in logs.** `console.error` / `console.log` must NOT include request bodies, emails, names, messages, or HubSpot response bodies (HubSpot echoes input back in error payloads). Log status codes, error codes, and request IDs only. Same rule applies to error responses returned to clients — return generic messages, not raw upstream errors.
- **Don't switch `/lead` to upsert.** See the worker section above — the public, unauthenticated endpoint stays create-only with `409 → deduped`.
- **Subresource integrity / CSP**: when adding any new `<script>` or `<link>` tag in `index.html`, prefer self-hosting; if a third party is unavoidable, pin the version, use `https://` (never `//`), and add `integrity` + `crossorigin="anonymous"` when the asset is versioned. CSP is enforced via Cloudflare Pages `_headers` (or hosting equivalent) — keep `script-src` tight; if you add a domain, document why.
- **Dependencies**: `npm audit --omit=dev` must be clean for new deps. Don't add a package without checking weekly downloads + last publish date.

### Accessibility (WCAG 2.2 AA)

- **Landmarks**: every page has exactly one `<main id="main">`, with `<header>`, `<nav>`, `<footer>` siblings. A "Skip to main content" link is the first focusable element in `<body>` and visually appears on focus.
- **Forms**: every input is wired with `<Label htmlFor>`, `aria-required` when required, `aria-invalid` when in error, and `aria-describedby` pointing at the error/hint id. Error messages render with `role="alert"` so they announce on appearance. The shared `Field` component in `src/pages/Index.tsx` already implements this contract — extend it; don't bypass it. `noValidate` on `<form>` is fine **only if** errors are surfaced via aria-described error text (it is here).
- **Decorative icons** (`lucide-react` icons that sit beside text) get `aria-hidden="true"`. Icons that convey meaning on their own get a `<span className="sr-only">` label or `aria-label` on the parent. The 5-star "Trusted since 2008" cluster is decorative beside the text — mark the icons `aria-hidden`.
- **Decorative images** use `alt=""`; meaningful images describe their content (current `<img src={logo} alt="James Consulting logo" />` is correct; the footer copy uses `alt=""` because the wordmark beside it is the actual label — keep that pattern).
- **Focus**: never remove `:focus-visible` outlines without a replacement. shadcn's `focus-visible:ring-*` classes must remain on interactive primitives.
- **Color contrast** ≥ 4.5:1 for text, 3:1 for non-text. Steel/technical-red token combinations have been chosen with this in mind — re-check with a contrast tool if you adjust the HSL values in `src/index.css`.
- **Motion**: respect `prefers-reduced-motion`. Tailwind's `motion-safe:` / `motion-reduce:` variants are available; new animations must gate on `motion-safe:`.
- **Keyboard**: every interactive control reachable and operable by keyboard alone. Don't put click handlers on `<div>` — use `<button>` / `<a>`.
- **Toasts**: prefer the `sonner` toaster for status messages (it's a polite live region by default). The shadcn `useToast` hook is wired and accessible — use it; don't roll your own.

### Localization / i18n

- **All user-visible strings are localizable.** Even though we currently ship English only, write code as if a future translation pass will swap strings. Concretely:
  - No string concatenation for sentences (`"Hello, " + name + "!"`). Use template strings with named slots that a future `t()` can adopt: `` `Hello, ${name}!` `` is fine *as a single phrase*; never split a sentence across JSX siblings ("Software built " + `<span>with you</span>` + ", not just for you." is OK because it's typographic emphasis, but flag any split that depends on grammar).
  - No hard-coded plural logic (`count === 1 ? "item" : "items"`). When plurals appear, add a comment `TODO(i18n): plural` so the eventual ICU MessageFormat extraction is mechanical.
  - Dates/numbers/currency use `Intl.DateTimeFormat` / `Intl.NumberFormat` with the user's locale — never hand-format. The footer uses `new Date().getFullYear()` which is locale-safe.
  - `<html lang>` is the source of truth for locale. Direction-sensitive layout uses logical CSS properties (`ms-*`, `me-*`, `ps-*`, `pe-*`) where Tailwind supports them; avoid `ml-*`/`mr-*` if the value is text-flow-relative.
  - Keep strings in JSX (or in adjacent `const` tables like `SERVICES`, `TRUST_POINTS` in `pages/Index.tsx`). Don't embed user-facing copy in `src/lib/`, hooks, or the worker — those layers should surface error *codes* the UI then translates.
  - The worker returns machine-readable error payloads (`{ error: "validation_failed", fieldErrors: { email: "required" } }` style codes) — the **UI** translates them. Never return prose meant for end users from the worker.
- **Adding a real translation pipeline** (when needed): use `react-i18next` with namespaced JSON under `src/locales/<lang>/<ns>.json`, fall back to `en`, and load the active locale via the `<html lang>` attribute set on first paint. Don't introduce it speculatively — wait for the requirement.

