# James Consulting — Marketing Site

Source for **[jamesconsulting.biz](https://www.jamesconsulting.biz)** — the
James Consulting LLC marketing site, a single-page React app with a contact
form that creates HubSpot leads via a Cloudflare Pages Function.

> Repo will be renamed from `website-refresh` to a stack-neutral name after
> the in-flight release lands. Old git URLs auto-redirect; the Lovable
> integration will be reconnected from inside Lovable when that happens.

## Tech stack

| Layer | Stack |
|-------|-------|
| UI | Vite + React 18 + TypeScript, Tailwind CSS, shadcn/ui (Radix primitives), lucide-react icons |
| i18n | i18next + react-i18next; locale JSON under `src/locales/en/` (English only today; add `src/locales/<lng>/` and extend `supportedLngs` to introduce more); `eslint-plugin-i18next` enforces no literal user-facing strings |
| Forms | React Hook Form + Zod validation |
| Edge / API | Cloudflare Pages + Pages Functions (`functions/api/lead.ts`) |
| CRM | HubSpot v3/v4 CRM (contacts + companies + association) via Private App token |
| Unit tests | Vitest (jsdom) + Testing Library, Gherkin-driven via `@amiceli/vitest-cucumber` |
| Browser tests | Playwright + `playwright-bdd` (Gherkin features under `features/`) |
| CI/CD | GitHub Actions (`.github/workflows/ci.yml`) — single pipeline for lint/typecheck/unit/E2E/preview/deploy/post-deploy E2E/rollback |
| Nightly canary | `.github/workflows/canary.yml` — real-browser submission against prod, asserts contact + company creation in HubSpot, archives both |

## Quick start

```sh
# Prereqs: Node 26 LTS (see .nvmrc), npm 11+
npm install
npm run dev               # Vite dev server on http://localhost:8080
npm run dev:functions     # Same, but proxied through Wrangler so /api/* works locally
```

`dev:functions` requires a `.dev.vars` at the repo root (gitignored) with at
minimum `HUBSPOT_PRIVATE_APP_TOKEN=<token>` so the Pages Function can call
HubSpot end-to-end.

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` | Vite dev server (UI only — `/api/lead` will 404) |
| `npm run dev:functions` | Wrangler-proxied dev server (UI + Pages Functions) |
| `npm run build` | Production build into `dist/` |
| `npm run lint` | ESLint over the repo (flat config; rule overrides per-folder for shadcn primitives, tests, and i18n) |
| `npm run typecheck` | `tsc --noEmit` for both app and Functions tsconfigs |
| `npm run test` | Vitest unit + Gherkin-feature tests once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:e2e` | Playwright BDD against the dev server (mocks `/api/lead`) |
| `npm run test:e2e:deployed` | Playwright BDD against `$E2E_BASE_URL` (real deploy) |
| `npm run test:e2e:canary` | Browser-driven nightly canary against prod (real HubSpot round-trip) |
| `npm run pages:deploy` | Deploy `dist/` to Cloudflare Pages (`jc-website` project) |

## Project layout

```
src/                      React app (UI, hooks, locales, tests)
  components/
    ui/                   shadcn/ui primitives (don't edit by hand; regen via shadcn CLI)
  pages/                  Top-level routes (Index = single-page marketing site)
  locales/en/             i18n JSON catalogs (English only today)
  test/                   Vitest setup (jsdom, matchMedia polyfill, i18n bootstrap)
functions/
  api/lead.ts             POST /api/lead — Zod-validates, posts to HubSpot, links to company
features/
  *.feature.test.ts       Gherkin specs run by Vitest (unit-level BDD)
  e2e/                    Playwright BDD against dev/deployed builds
  canary/                 Nightly browser-driven prod canary
.github/workflows/
  ci.yml                  Build → unit → E2E local → preview/deploy → E2E deployed → rollback
  canary.yml              Nightly + on-demand browser canary
AGENTS.md                 Universal agent rules (BDD/TDD, security, observability, GitFlow, PR loop)
src/AGENTS.md             Stack-specific rules (Vite/React/Tailwind/Pages Functions)
```

## Branching (GitFlow)

| Branch | From | Merges to | Deploys to |
|--------|------|-----------|------------|
| `feature/*` | `develop` | `develop` | Per-PR Cloudflare Pages preview (auto-cleaned on close) |
| `bugfix/*` | `develop` | `develop` | Per-PR preview |
| `release/x.y.z` | `develop` | `main` **and** `develop` | Staging alias `release-x-y-z.<project>.pages.dev` |
| `hotfix/x.y.z` | `main` | `main` **and** `develop` | Per-PR preview |
| `develop` | — | (target) | `develop.<project>.pages.dev` |
| `main` | — | (target) | Production (`www.jamesconsulting.biz`) |

`release/*` and `hotfix/*` MUST be back-merged to `develop` after merging
to `main`, otherwise the next release cut from `develop` will be missing
the fix.

## Required GitHub configuration

**Repository secrets** (per `prod` / `staging` / `dev` environment):

- `CF_API_TOKEN`, `CF_ACCOUNT_ID` — Cloudflare deploy credentials
- `HUBSPOT_PRIVATE_APP_TOKEN` — HubSpot Private App token. The site needs
  `crm.objects.contacts.write`; the canary also reads and archives contacts
  and companies
- `CANARY_BYPASS_TOKEN` (`prod` only) — shared secret matching the
  Cloudflare WAF Custom Skip rule for the canary

**Repository variables**:

- `E2E_BASE_URL` — deployed-environment base URL (per env)
- `VITE_TURNSTILE_SITE_KEY` (optional, repository-scoped) — Cloudflare Turnstile site key; see
  [Abuse protection setup](#abuse-protection-setup)
- `CF_PAGES_PROJECT` — `jc-website`

## Contact form data flow

```
Browser (React form, Zod-validated client-side, optional Turnstile widget)
  └─ POST /api/lead  (application/json)
       └─ Cloudflare Pages Function (functions/api/lead.ts)
            ├─ Origin must match the site            (else 403 forbidden_origin)
            ├─ Content-Type must be application/json (else 415)
            ├─ Body at most 16 KB                    (else 413)
            ├─ Validates fields server-side          (else 400)
            ├─ Turnstile siteverify, if configured   (else 403 captcha_failed)
            └─ POST /crm/v3/objects/contacts         (create only; 409 = already exists)
```

HubSpot's "Automatically create and associate companies with contacts"
setting links the company. The function returns `{ "ok": true }` for both a
new and an existing contact and never echoes the upstream HubSpot body to the
browser.

### Abuse protection setup

1. **Turnstile** (bot check). The widget already exists (Managed mode),
   site key `0x4AAAAAAGhjw92czcK8xNf0`. Its hostnames must be the production
   hostname and `jc-website-380.pages.dev`, with no `*.` (Turnstile rejects
   wildcards, and a hostname also authorizes its subdomains, so every
   branch preview is covered).
   - **Site key**: public, so CI bakes it into the preview and deploy builds
     (`.github/workflows/ci.yml`). A repository variable
     `VITE_TURNSTILE_SITE_KEY` overrides it. Local and mocked-E2E builds get
     no key and render no widget.
   - **Secret key**: a Pages secret, `TURNSTILE_SECRET_KEY`, in both Pages
     environments. Copy it from the dashboard (Turnstile → the widget →
     Settings) and paste it at the prompt, so it never lands in shell
     history:
     ```bash
     npx wrangler pages secret put TURNSTILE_SECRET_KEY --project-name=jc-website --env=production
     npx wrangler pages secret put TURNSTILE_SECRET_KEY --project-name=jc-website --env=preview
     ```
   - **Server checks**: `/api/lead` accepts a token only when siteverify
     reports `success`, the action `contact` (the form's widget sends it),
     and a hostname in `TURNSTILE_HOSTNAMES` (optional Pages variable,
     comma-separated). When that is unset, the hostname must be the one
     serving the request, which fits a same-origin form on production and
     on every preview.

   The server only enforces Turnstile once `TURNSTILE_SECRET_KEY` is set. Set
   it only on an environment whose deployment renders the widget, or every
   submission there is rejected. The site's CSP must allow
   `https://challenges.cloudflare.com` for scripts and frames.

   Pages secrets bind at deploy time, so **redeploy** production and any
   open preview branches after setting `TURNSTILE_SECRET_KEY` (and
   `CANARY_BYPASS_TOKEN` below). Until then the running deployment has no
   secret and accepts submissions without a Turnstile check. Re-run the
   deploy workflow, or push to the branch.

   **Check it**: on the deployed site, submit the form once (it succeeds),
   then replay the same request from the browser's network tab (Copy as
   fetch). The replay gets 403 `captcha_failed`, because tokens are
   single-use.
2. **Canary.** Set the Pages secret `CANARY_BYPASS_TOKEN` (Production) to the
   same value as the GitHub secret, so the canary's `X-Canary-Auth` header
   skips Turnstile.
3. **Rate limit.** Add a WAF rate-limiting rule in the Cloudflare dashboard
   (Security → WAF → Rate limiting rules): match
   `http.request.uri.path eq "/api/lead" and http.request.method eq "POST"`,
   count by IP, for example 5 requests per 1 minute, action Block for
   10 minutes. Exclude the canary with
   `not any(http.request.headers["x-canary-auth"][*] eq "<token>")`, or
   rely on its low volume.

## Testing strategy

- **Unit + Gherkin-feature tests** (`npm run test`) — fast, run on every
  commit in CI. Specs live alongside source as `*.feature.test.ts`.
- **Local E2E** (`npm run test:e2e`) — Playwright BDD against the dev
  server with `/api/lead` stubbed. Asserts UI flow + form-validation
  surface area without touching HubSpot.
- **Deployed E2E** (`npm run test:e2e:deployed`) — runs in CI after each
  deploy against the real Cloudflare Pages alias for that branch. Uses
  `X-Test-Mode` so `/api/lead` short-circuits *before* HubSpot.
- **Nightly canary** (`npm run test:e2e:canary`) — real browser, real
  HubSpot, real WAF. Asserts contact + company creation + association,
  then archives both. See `.github/workflows/canary.yml`.

## Agent / contributor rules

Both AI agents and humans should read [AGENTS.md](AGENTS.md) (universal) and
[src/AGENTS.md](src/AGENTS.md) (stack-specific) before touching code. Key
non-negotiables: BDD/TDD-first, vertical slices over horizontal layers,
i18n every user-facing string, WCAG 2.1 AA, OWASP Top 10:2025, structured
logging with correlation IDs.

## Lovable

This repo was bootstrapped with [Lovable](https://lovable.dev) and is still
linked to a Lovable project. Edits made in Lovable push commits here;
edits made here are picked up by Lovable on its next sync. Direct
contributions via this repo are fine — keep PRs small and follow the
GitFlow above.

## License

Proprietary — © James Consulting LLC. All rights reserved.
