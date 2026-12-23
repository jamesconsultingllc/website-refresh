# Client-Side Agent Instructions (TypeScript)

> **Frontend-specific directives.** The shared rules at the [repo root AGENTS.md](../AGENTS.md) also apply.

---

## TypeScript Strict Mode

The template default is `"strict": true`. **This repo deliberately deviates** — `tsconfig.json` has `strictNullChecks: false`, `noImplicitAny: false`, `noUnusedLocals: false`, `noUnusedParameters: false`, `allowJs: true`. Reason: original Lovable scaffold + existing UI code relies on the looser settings. Don't re-enable strictness piecemeal — large parts of the tree won't compile. If a future cleanup tightens this, do it as a single dedicated PR with all the type fixes.

---

## Project Structure

This is a small marketing SPA, not a multi-feature business app, so the strict "vertical slice per feature" layout doesn't apply. Current layout:

```
src/
├── pages/             # Route components (Index, NotFound)
├── components/        # Page sections that compose UI primitives
│   └── ui/            # shadcn/ui primitives in use — generated, treat as read-only
├── hooks/             # Shared React hooks (use-toast)
├── lib/               # Pure utilities (cn(), etc.)
├── assets/            # Imported static assets
└── test/
    └── setup.ts       # Vitest global setup (matchMedia polyfill)

functions/
└── api/
    └── lead.ts        # Cloudflare Pages Function — HubSpot lead endpoint
```

When adding a new route, add it **above** the catch-all `*` route in `src/App.tsx`.

---

## Lazy Loading (Route-Level Code Splitting)

For new top-level routes, lazy-load the page component:

```tsx
import { lazy, Suspense } from "react";

const NewPage = lazy(() => import("./pages/NewPage"));

<Routes>
  <Route path="/new" element={
    <Suspense fallback={<LoadingSpinner />}>
      <NewPage />
    </Suspense>
  } />
</Routes>
```

`pages/Index.tsx` is the landing page — keep it eagerly imported.

---

## Accessibility Requirements

### Rules

- Semantic HTML elements (`<button>`, `<nav>`, `<main>`, `<article>`)
- ARIA attributes only where semantic HTML is insufficient
- Keyboard navigation for all interactive elements
- Visible focus indicators — never strip `:focus-visible` without a replacement; shadcn's `focus-visible:ring-*` classes must remain on interactive primitives
- Color contrast: 4.5:1 for text, 3:1 for non-text — re-verify with a contrast tool whenever HSL tokens in `src/index.css` change
- Alt text for all meaningful images; `alt=""` for decorative ones
- **Decorative icons** (lucide-react icons that sit beside text) get `aria-hidden="true"`. Icons that convey meaning standalone get a `<span className="sr-only">` label or `aria-label` on the parent
- **Skip-to-content link** is the first focusable element in the page; it visually appears on focus
- Form labels associated with inputs
- Minimum 44x44px touch targets
- **Motion**: respect `prefers-reduced-motion`; gate new animations on `motion-safe:`

### Forms

Every input is wired with `<Label htmlFor>`, `aria-required` when required, `aria-invalid` when in error, and `aria-describedby` pointing at the error/hint id. Error messages render with `role="alert"` so they announce on appearance. The shared `Field` component in `src/pages/Index.tsx` already implements this contract — extend it; don't bypass it. `noValidate` on `<form>` is fine **only if** errors are surfaced via aria-described error text (it is here).

### Skip Link Pattern

```tsx
{/* First element inside <body> / root layout */}
<a
  href="#main"
  className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-4 focus:bg-background focus:text-foreground"
>
  Skip to main content
</a>

{/* Target */}
<main id="main">{children}</main>
```

### Toasts

Use the shadcn `useToast` hook for status messages: it is wired and accessible, so don't roll your own.

---

## Localization Requirements

We currently ship English only, but write code as if a future translation pass will swap strings.

### Rules

- **Never hardcode user-facing strings in a way that resists translation.** Today: keep strings in JSX (or in adjacent `const` tables like `SERVICES`, `TRUST_POINTS` in `pages/Index.tsx`). Don't embed user-facing copy in `src/lib/`, hooks, or the Pages Function — those layers should surface error *codes* the UI then translates.
- No string concatenation for sentences (`"Hello, " + name + "!"`). Use template strings: `` `Hello, ${name}!` `` is fine *as a single phrase*; never split a sentence across JSX siblings unless it's typographic emphasis only.
- No hard-coded plural logic (`count === 1 ? "item" : "items"`). When plurals appear, add a comment `TODO(i18n): plural` so the eventual ICU MessageFormat extraction is mechanical.
- Dates/numbers/currency use `Intl.DateTimeFormat` / `Intl.NumberFormat` — never hand-format.
- `<html lang>` is the source of truth for locale. Direction-sensitive layout uses logical CSS properties (`ms-*`, `me-*`, `ps-*`, `pe-*`) where Tailwind supports them; avoid `ml-*`/`mr-*` if the value is text-flow-relative.
- The Pages Function returns machine-readable error payloads (`{ error: "validation_failed", fieldErrors: { email: "required" } }` style codes) — the **UI** translates them. Never return prose meant for end users from server-side code.

### Adding a Real Translation Pipeline

When the requirement comes in: use `react-i18next` with namespaced JSON under `src/locales/<lang>/<ns>.json`, fall back to `en`, and load the active locale via the `<html lang>` attribute set on first paint. Don't introduce it speculatively — wait for the requirement.

---

## Mobile Responsiveness

**Mobile-first CSS approach.** Design for mobile viewport first, enhance for desktop.

### Rules

- Base styles target mobile; use `sm:`, `md:`, `lg:`, `xl:` to add desktop complexity
- Touch-friendly: minimum 44x44px interactive targets
- No horizontal scrolling on any viewport
- Minimum 16px body text
- Test at 320px, 375px, 768px, 1024px, 1440px

---

## Error Handling (Frontend)

- Pages Function returns error codes — client maps to user-friendly messages (today: hardcoded English; future: `t(`errors.${code}`)`)
- Show user-friendly messages, never stack traces or raw upstream errors
- Use React Error Boundaries for unexpected crashes
- For form-level failures, surface via `useToast`

---

## Logging & Telemetry (Frontend)

This repo currently uses HubSpot's tracking script (`hs-script-loader`) embedded in `index.html` for visitor analytics. There is no OpenTelemetry instrumentation yet.

If you add structured logging or telemetry:

- Use structured context objects, not template literals (`logger.info("Form submitted", { formId, ... })` not `` logger.info(`Form ${formId} submitted`) ``)
- Never log PII (emails, names, message bodies)
- Never log tokens, API keys, secrets

---

## Documentation (TypeScript)

Use JSDoc for all public exports of shared utilities/hooks:

```typescript
/**
 * Composes className strings with tailwind-merge collision handling.
 * @example cn("px-2", condition && "px-4") // → "px-4"
 */
export function cn(...inputs: ClassValue[]) { ... }
```

---

## Repo-Specific (website-refresh)

Single-page marketing site for James Consulting. Vite + React 18 + TypeScript + Tailwind + shadcn/ui, deployed to Cloudflare Pages with Pages Functions for the lead-form endpoint.

### Commands

- `npm run dev` — Vite dev server on `http://localhost:8080` (host `::`, HMR overlay disabled).
- `npm run dev:functions` — `wrangler pages dev` proxying Vite, exposes `/api/*` Functions locally.
- `npm run build` / `npm run build:dev` — production / development-mode build.
- `npm run lint` — ESLint (flat config, `eslint.config.js`). `@typescript-eslint/no-unused-vars` is intentionally off.
- `npm test` — Vitest (jsdom) one-shot. `npm run test:watch` for watch mode.
- Run a single test: `npx vitest run src/path/to/file.test.tsx` or `npx vitest run -t "test name"`.
- `npm run pages:deploy` — manual Pages deploy (CI normally handles this).
- `npm run pages:secret:preview` / `npm run pages:secret:prod` — push HubSpot secret to Pages env (interactive, prompts for value).
- npm is the only toolchain: `package-lock.json` is the single lockfile and every CI job runs `npm ci`. Don't commit a `bun.lock` (a stale second lockfile pins old, vulnerable versions and keeps Dependabot alerts open).

### Architecture

- Entry: `src/main.tsx` → `src/App.tsx`. `App.tsx` wires `TooltipProvider` and the shadcn `Toaster` (`@/components/ui/toaster`), then `BrowserRouter` with two routes: `/` → `pages/Index.tsx`, `*` → `pages/NotFound.tsx`. New routes go **above** the catch-all `*` route.
- `src/components/ui/` is shadcn/ui — generated via the shadcn CLI per `components.json` (style `default`, base color `slate`, CSS variables, alias `@/components/ui`). Treat these files as generated: regenerate with `npx shadcn@latest add <component>` rather than hand-editing where possible. Only the components the app uses are kept; add others with the same command when needed (it also installs their Radix packages).
- Page sections currently live in `src/pages/Index.tsx`; shared components go in `src/components/` and compose primitives from `components/ui`.
- `src/lib/utils.ts` exports `cn()` (clsx + tailwind-merge). Use it for all conditional className composition.
- `src/hooks/` holds shared hooks (`use-toast`). The toast hook is the bridge to the shadcn `Toaster`. There is no Sonner toaster and no react-query; add them back only when something uses them.
- Vite config dedupes `react`, `react-dom`, `react/jsx-runtime`, `react/jsx-dev-runtime` — preserve these if you touch the resolve config (Lovable's preview environment hoists deps oddly without it). `lovable-tagger` runs only in development mode; don't remove it (Lovable depends on it for component selection in their editor).
- The `@/*` path alias maps to `src/*` (mirrored in `vite.config.ts` and `vitest.config.ts`).

### Styling System

Tailwind CSS v4 is configured CSS-first: the `@theme` block in `src/index.css` (there is no `tailwind.config.ts`) drives a custom design system on top of shadcn defaults. PostCSS runs `@tailwindcss/postcss`; `tailwindcss-animate` is loaded with `@plugin`.

- Brand palette is exposed as CSS variables consumed via `hsl(var(--token))`. Custom scales: `steel.{700..950}`, plus the standard shadcn semantic tokens (`primary`, `secondary`, `muted`, `accent`, `card`, `popover`, `sidebar.*`).
- Brand red is `--brand-red` (used directly via arbitrary `bg-[hsl(var(--brand-red))]` classes). The legacy `technical-red` Tailwind token is broken (CSS var was never declared) — don't reach for it.
- Fonts: `font-sans` = Plus Jakarta Sans, `font-mono` = IBM Plex Mono.
- Custom shadows (`shadow-red`, `shadow-soft`) and `bg-gradient-soft` are wired to CSS variables defined in `src/index.css` — change tokens there, not in the Tailwind config.
- Dark mode is class-based. There is no theme provider installed; if dark mode is added, toggle the class (e.g. with `next-themes`) rather than ad-hoc `dark:` variants tied to system preference.

### Pages Function: `functions/api/lead.ts`

Cloudflare Pages Function exporting `onRequestPost: PagesFunction<Env>`. Endpoint `POST /api/lead` validates `{ firstname, lastname, email, company?, message? }`, then:

1. Creates a HubSpot CRM v3 contact (`POST https://api.hubapi.com/crm/v3/objects/contacts`).
2. Treats `409` (contact already exists) as success and leaves the existing record untouched.
3. Returns `{ "ok": true }` for both a new and an existing contact. No record ids or "deduped" flag: the endpoint is public, so any difference would let anyone check whether an email is in the CRM.

Company creation and the contact↔company association are done by HubSpot's "Automatically create and associate companies with contacts" setting, not by this function.

Required bindings on Pages: secret `HUBSPOT_PRIVATE_APP_TOKEN` (scope `crm.objects.contacts.write`). Pages env scopes are **Production** + **Preview** — push the secret to both:

```bash
npm run pages:secret:preview     # covers develop, release/*, feature/*
npm run pages:secret:prod        # covers main
```

Same-origin fetch — **no CORS code** in the Function. Don't reintroduce it.

When changing contact-creation logic or adding new HubSpot calls, consult the HubSpot API reference: https://developers.hubspot.com/docs/api-reference/latest/overview (Contacts: https://developers.hubspot.com/docs/api-reference/crm-contacts-v3/contacts). Stay on v3.

**Do not switch this endpoint to `POST /crm/v3/objects/contacts/batch/upsert` (or any upsert keyed by `email`).** The endpoint is public and unauthenticated, so upsert-by-email would let any caller overwrite arbitrary fields on an existing HubSpot contact by submitting that contact's email. The current create-only flow (`409` answered like a new contact, existing record untouched) is the deliberate secure default. If a future change genuinely needs upsert semantics, gate it first (e.g. Cloudflare Turnstile verification, an authenticated origin signature, or moving the call behind a server-side authenticated path).

### Cross-Cutting Repo Standards

**Every change — frontend or Function — must satisfy these:**

- **Never call HubSpot, or any 3rd-party API requiring a secret, from the browser.** Secrets live only as Pages secrets (`wrangler pages secret put …`) or `.dev.vars` locally. No `VITE_*` env var ever holds a credential — `VITE_*` is bundled into client code.
- **Validate twice.** Client-side validation is UX; the Function re-validates every field with explicit length caps, type checks, and an allowlist of accepted property names before forwarding to HubSpot. Never spread user input into HubSpot `properties` (`{ ...body }`) — copy known fields one by one.
- **Security response headers on every Function response** (including errors): `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `Cross-Origin-Resource-Policy: same-site`. Frontend HTML must keep `<html lang>` set and avoid protocol-relative (`//host/...`) script/asset URLs — always `https://`.
- **No PII in logs.** `console.error` / `console.log` must NOT include request bodies, emails, names, messages, or HubSpot response bodies (HubSpot echoes input back in error payloads). Log status codes, error codes, and request IDs only. Same rule applies to error responses returned to clients — return generic messages, not raw upstream errors.
- **Subresource integrity / CSP**: when adding any new `<script>` or `<link>` tag in `index.html`, prefer self-hosting; if a third party is unavoidable, pin the version, use `https://` (never `//`), and add `integrity` + `crossorigin="anonymous"` when the asset is versioned.
- **Dependencies**: `npm audit --omit=dev` must be clean for new deps. Don't add a package without checking weekly downloads + last publish date.

### Tests

This repo uses three layers of tests, all required by AGENTS.md (BDD + TDD First):

1. **Vitest unit tests** (jsdom + `@testing-library/jest-dom`, `globals: true`).
   - Test files: `src/**/*.{test,spec}.{ts,tsx}` and `functions/**/*.{test,spec}.ts`.
   - `src/test/setup.ts` polyfills `window.matchMedia` and initializes i18n so `t()` resolves to English in tests.
   - Run: `npm test` (one-shot) or `npm run test:watch`.
2. **vitest-cucumber BDD** for the Pages Function (`features/api/*.feature` + matching `*.feature.test.ts`).
   - Runner: `@amiceli/vitest-cucumber`. Picked up by the same `vitest run` command.
   - Use `BeforeEachScenario` / `AfterEachScenario` (NOT plain `beforeEach`) — vitest-cucumber treats each step as its own test, so plain `beforeEach` resets state between steps.
3. **playwright-bdd E2E + axe** for user journeys (`features/e2e/*.feature` + `features/e2e/steps/*.ts`).
   - Runner: `playwright-bdd` + `@playwright/test`. Run: `npm run test:e2e` (or `:ui` for the inspector).
   - `features/e2e/accessibility.feature` runs `@axe-core/playwright` against the home page and contact form, asserting **zero** WCAG 2 A/AA violations. Treat this as the contract: failures here are bugs, not warnings.
   - The `webServer` config builds with `--mode development` and serves via `vite preview`, so it does NOT depend on a real HubSpot token. Steps mock `/api/lead` with `page.route()`.
   - Generated specs land in `.features-gen/` (gitignored).
   - playwright-bdd quirk: step callbacks must use object-destructuring on the first arg (`({ page }, foo)` or `({}, foo)`). `({}, ...)` is intentional when the step doesn't need `page`; the `no-empty-pattern` ESLint rule is disabled for `features/**`.
   - `createBdd()` does NOT export `And` / `But` — Gherkin `And`/`But` steps reuse the previous keyword's registration. Always import `Given` / `When` / `Then` only.
4. **CI**: every push and PR runs `lint + test + build`. The mocked E2E job (browser + axe) runs on every PR too, and a merge needs it to pass. The deployed E2E job runs after each branch deployment, not for pull request previews. Failures upload the `playwright-report/` artifact.

When adding a new feature: write the `.feature` first, then the unit tests, then the implementation. The Pages Function (`functions/api/lead.ts`) is fully covered by both unit tests and BDD scenarios — keep it that way.

### Localization (i18n)

`react-i18next` is wired up; English is the only shipped locale.

- Init: `src/i18n/index.ts` loads `src/locales/en/common.json` synchronously and syncs `<html lang>` on `languageChanged`. Imported once from `src/main.tsx` (and re-imported in `src/test/setup.ts` so component tests resolve translations).
- All user-visible strings live in `src/locales/<lang>/common.json`. Keys are namespaced: `nav.*`, `hero.*`, `services.*`, `trust.*`, `contact.*`, `footer.*`, `notfound.*`.
- Use `useTranslation()` + `t("key")` for plain text. Use the `<Trans>` component when typographic emphasis (e.g. a colored span) splits a sentence — never split a translatable sentence across raw JSX siblings.
- Lint-enforced: `eslint-plugin-i18next`'s `no-literal-string` runs at **error** severity over `src/**/*.{ts,tsx}` (with overrides for tests, `src/i18n/**`, and `src/components/ui/**`). Any new hardcoded JSX text or user-facing attribute (`alt`, `title`, `aria-label`, `placeholder`, `label`) **fails CI** until extracted to a key.
- Zod `.min(1, "...")` / `.email("...")` messages are the **i18n key**, not English. The form translates them at render time (`setErrors` calls `t(v[0])`). Add the matching key under `contact.errors.*`.
- Dates / numbers / currency: always use `Intl.DateTimeFormat` / `Intl.NumberFormat` with the user's locale — never hand-format. The footer year uses `new Date().getFullYear()` interpolated via `t("footer.copyright", { year })`.
- Adding a new locale: drop a sibling JSON under `src/locales/<lang>/common.json`, add the code to `supportedLngs` in `src/i18n/index.ts`, and the `htmlTag` + `navigator` detector in that file will pick it up.

### Branching

Git Flow (also covered in root [AGENTS.md](../AGENTS.md)):

- `main` — production. Only release/hotfix merges land here.
- `develop` — integration branch; default base for new work.
- `feature/<short-kebab-name>` — branched from `develop`, merged back into `develop` via PR.
- `release/<version>` — branched from `develop` when preparing a release; merged into both `main` and `develop`.
- `hotfix/<short-kebab-name>` — branched from `main` for urgent production fixes; merged into both `main` and `develop`.

Never commit directly to `main` or `develop`. Never start a feature off `main`.

### Cloudflare Pages

- Pages project: `jc-website` (account: James Consulting LLC, `bf3acce3eec35eea7d8b29e5bcdfd942`).
- Two environments only: **Production** (production branch = `main`) and **Preview** (everything else). All non-production branches share one set of secrets/vars.
- Every deployed branch gets a stable alias `<branch>.jc-website-380.pages.dev`. The branch is lowercased, non-`[a-z0-9]` runs collapse to a single dash, and the result is truncated to 63 characters (the DNS label max). Keep branch names short to avoid practical UX issues with very long preview URLs.
- Custom domains attach to the production deployment only — there's no per-branch custom-domain routing today.
- Deployments are immutable. New pushes create new deployments; old ones can be deleted via `wrangler pages deployment delete <id> --project-name=jc-website -f`.
- Secrets bind at deploy time, not request time. After pushing a new secret to Preview/Production, **redeploy** for it to take effect.

#### Deployment pruning (`.github/workflows/prune-pages-deployments.yml`)

- Runs after every CI / Deploy run on `main`, `develop` or `release/*`, weekly (Sundays), and by hand (dry run by default).
- Skips while a CI / Deploy push or manual run is in flight, so it never deletes a rollback target that run still needs.
- Keeps only the latest successful deployment of `develop`, `release/*` and open PR branches (plus anything newer), the newest 5 successful production deployments (rollback targets) and the live production deployment. Deletes every deployment of any other branch, including branches that no longer exist or have no open PR.
- Old deployments keep their old code and stay reachable at their `<id>.<project>.pages.dev` URL until deleted, so pruning also retires builds that predate a security fix.
- The rules live in `scripts/prune-pages-plan.mjs`, tested by `scripts/prune-pages-plan.test.ts`.

#### Per-PR preview lifecycle (`.github/workflows/ci.yml`)

- PRs from `feature/*` or `hotfix/*` heads (same-repo only — fork PRs are skipped because they can't access `CLOUDFLARE_API_TOKEN`) get an automatic preview deploy on `opened`/`synchronize`/`reopened`. The workflow comments (and updates) a sticky URL on the PR. `release/*` PRs are intentionally **excluded** from per-PR preview because the `push` trigger on the same SHA already deploys to the `release-<name>.<project>.pages.dev` staging alias — reviewers validate against that.
- The build runs with `VITE_SITE_URL=https://<sanitized-branch>.<project>.pages.dev` and `VITE_ROBOTS=noindex, nofollow` so the preview never gets indexed.
- On `pull_request: closed` (merged or not) for `feature/*` or `hotfix/*` heads, a cleanup job pages through the CF API (`/accounts/:id/pages/projects/:project/deployments?env=preview`) and deletes every deployment whose `deployment_trigger.metadata.branch` equals the PR head ref. CF removes the branch alias once the last deployment is gone.
- `release/*` PRs are also **excluded from cleanup**. Push deploys to `release/**` use `--branch=${{ github.ref_name }}`, so the staging deployment lives in the same CF preview env with `metadata.branch == release/<name>`. If cleanup ran on the release PR's close event, it would delete that staging deployment — the exact artifact production promotes from. Stale release-branch deployments are instead garbage-collected when the release branch itself is deleted post-merge.
- The cleanup comment marker is `<!-- pages-preview-comment -->` — keep that string stable so updates target the right comment.
- Concurrency: preview deploys cancel superseded runs on the same PR (`pages-preview-<pr#>`); cleanup never cancels (`pages-preview-cleanup-<pr#>`, `cancel-in-progress: false`).

---

## Client-Side Checklist (Pre-Merge)

- [ ] All user-facing strings kept in JSX or adjacent `const` tables (translation-ready)
- [ ] Skip-to-content link present in every layout
- [ ] Mobile layout tested at 320px, 375px, 768px, 1024px, 1440px
- [ ] Pages Function errors mapped to user-friendly messages on the client
- [ ] No PII in `console.error`/`console.log`
- [ ] No secrets in `VITE_*` env vars
- [ ] `npm run lint` passes
- [ ] `npm test` passes
- [ ] `npm run build` passes
