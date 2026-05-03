#!/usr/bin/env pwsh
<#
.SYNOPSIS
  Generate a single E2E_TEST_MODE_TOKEN and install it on GitHub environment
  secrets and the Cloudflare Pages project secret.

.DESCRIPTION
  Both sides MUST hold the same value or the test-mode short-circuit in
  functions/api/lead.ts won't fire. With a missing or mismatched token, the
  function fails CLOSED with `403 test_mode_rejected` (it does NOT fall
  through to the real HubSpot path), so a drift bug surfaces as deployed-
  E2E failures rather than CRM pollution. Still, you want them in sync so
  the deployed E2E suite can actually short-circuit and pass.

  Pages secrets only take effect on the NEXT deploy — push an empty commit
  or trigger workflow_dispatch after running this script.

.PARAMETER Repo
  GitHub repo in `org/name` form. Defaults to env var REPO.

.PARAMETER CfAccountId
  Cloudflare account id. Defaults to env var CLOUDFLARE_ACCOUNT_ID
  (the repo's standard name, used by .github/workflows/ci.yml), then
  CF_ACCOUNT_ID for backward compatibility.
  Run `npx wrangler whoami` to list available account ids.

.PARAMETER CfProject
  Cloudflare Pages project name. Defaults to env var PAGES_PROJECT_NAME
  (the repo's standard name, used by .github/workflows/ci.yml), then
  CF_PROJECT for backward compatibility.

.PARAMETER Environments
  GitHub environments to set the secret on. Default: dev, staging, prod.

  Subsets are only allowed when -ExistingToken is supplied — the script's
  default mode generates a FRESH token and writes it to BOTH Cloudflare
  Pages environments (production + preview), so updating only a subset of
  GitHub environments would leave the omitted ones sending the OLD token
  while Pages validates the NEW one (-> 403 test_mode_rejected on the
  omitted envs' deployed E2E). Pass -ExistingToken when you genuinely
  need to propagate an already-rotated token to one missing environment.

.PARAMETER ExistingToken
  Reuse an existing token instead of generating a fresh one. Has NO env-var
  default — the script's primary purpose is rotation, and silently re-using
  whatever value is exported in `$env:E2E_TEST_MODE_TOKEN` (commonly set so
  `npm run test:e2e:deployed` can run) would turn rotation into a no-op
  while still reporting success.

.PARAMETER SkipPreview
  Skip setting the secret on the Cloudflare Pages 'preview' environment.
  The default is to set BOTH production and preview because branch deploys
  (`develop` -> dev alias, `release/*` -> staging alias) run on Cloudflare's
  preview environment, not production. Setting only production after a
  rotation will leave non-prod deploys validating the OLD token while CI
  sends the NEW one, which surfaces as `403 test_mode_rejected` in the
  deployed E2E runs until the preview secret catches up.

  Only allowed alongside -ExistingToken (same footgun as a subset
  -Environments rotation). When generating a fresh token, the script
  refuses -SkipPreview so the dev/staging deployed envs can't be stranded
  on the old preview secret.

.EXAMPLE
  ./scripts/setup-e2e-test-mode-token.ps1 -Repo org/repo -CfAccountId abc123 -CfProject my-site

.EXAMPLE
  # Propagate a previously-rotated token to a single GitHub environment
  # whose secret got out of sync (e.g. someone added a new `dev` env after
  # the last rotation). -ExistingToken is REQUIRED for subset rotations
  # so we don't strand the omitted envs on the old token.
  $env:REPO='org/repo'; $env:CLOUDFLARE_ACCOUNT_ID='abc123'; $env:PAGES_PROJECT_NAME='my-site'
  ./scripts/setup-e2e-test-mode-token.ps1 -Environments dev -ExistingToken $env:E2E_TEST_MODE_TOKEN -SkipPreview

.NOTES
  Requires: gh CLI (authed), npx wrangler (authed against the CF account).
  Cross-platform: works on PowerShell 7+ on macOS, Linux, and Windows.
#>

[CmdletBinding()]
param(
    [string]$Repo = $env:REPO,
    # Prefer the repo's standard env-var names; fall back to the older ones.
    [string]$CfAccountId = $(if ($env:CLOUDFLARE_ACCOUNT_ID) { $env:CLOUDFLARE_ACCOUNT_ID } else { $env:CF_ACCOUNT_ID }),
    [string]$CfProject = $(if ($env:PAGES_PROJECT_NAME) { $env:PAGES_PROJECT_NAME } else { $env:CF_PROJECT }),
    [string[]]$Environments = @('dev', 'staging', 'prod'),
    # NO env-var default — see .PARAMETER docs above. Rotation must default to
    # generating a fresh token, never silently reusing the caller's exported one.
    [string]$ExistingToken,
    [switch]$SkipPreview
)

$ErrorActionPreference = 'Stop'

function Require-Param([string]$Name, [string]$Value) {
    if ([string]::IsNullOrWhiteSpace($Value)) {
        throw "$Name is required (pass as parameter or set the matching env var)."
    }
}
Require-Param 'Repo' $Repo
Require-Param 'CfAccountId' $CfAccountId
Require-Param 'CfProject' $CfProject

# Preflight: GitHub CLI must be installed AND authenticated before we touch
# any Pages secrets. Pages writes happen first (see ORDERING note below)
# and we DO NOT roll them back on a later `gh secret set` failure, so a
# missing/unauthed `gh` discovered halfway through would leave Pages
# holding the new token while every GitHub env still holds the old one.
# Verifying `gh` up front turns that into a no-op failure before any
# state changes.
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    throw "gh CLI not found on PATH. Install it (https://cli.github.com/) before running this script — it's required to write GitHub environment secrets and we refuse to touch Cloudflare Pages first if the GitHub side can't possibly succeed."
}
# `gh auth status` exits non-zero when not authenticated. Capture stderr so
# the thrown message includes gh's own diagnostic (e.g. "You are not logged
# into any GitHub hosts").
$ghAuth = & gh auth status 2>&1
if ($LASTEXITCODE -ne 0) {
    throw "gh CLI is not authenticated (gh auth status exit $LASTEXITCODE): $ghAuth. Run `gh auth login` before retrying — see preflight comment in this script for why we refuse to write Pages first."
}

# Guard against the "subset rotation strands omitted envs" footgun. If the
# caller is generating a fresh token (the default) but only updating a
# subset of GitHub environments, the omitted environments will keep
# sending the OLD token to Pages — which now validates the NEW one — and
# their deployed E2E will start failing with 403 test_mode_rejected. The
# only safe subset use-case is propagating an already-rotated token to a
# missing/new environment, which requires -ExistingToken.
#
# `-SkipPreview` is the same footgun in a different shape: `develop` (dev
# alias) and `release/*` (staging alias) deploy to Cloudflare's PREVIEW
# environment, so generating a fresh token and writing it only to Pages
# `production` leaves dev/staging deployed E2E validating against the
# OLD preview secret while CI sends the NEW one. So `-SkipPreview` is
# also only allowed alongside `-ExistingToken`.
$DefaultEnvironments = @('dev', 'staging', 'prod')
$missing = $DefaultEnvironments | Where-Object { $_ -notin $Environments }
if ([string]::IsNullOrWhiteSpace($ExistingToken)) {
    if ($missing.Count -gt 0) {
        throw ("Refusing to rotate to a fresh token while omitting GitHub environments: $($missing -join ', '). " +
               "Either include all environments ($($DefaultEnvironments -join ', ')) or pass -ExistingToken to propagate " +
               "an already-rotated token to the listed subset.")
    }
    if ($SkipPreview) {
        throw ("Refusing to rotate to a fresh token with -SkipPreview. The Cloudflare Pages 'preview' environment serves " +
               "branch deploys (develop -> dev, release/* -> staging), so writing only the 'production' Pages secret while " +
               "GitHub's dev/staging env secrets receive the new token will produce 403 test_mode_rejected on every " +
               "deployed E2E run for those branches. Pass -ExistingToken to legitimately propagate an already-rotated " +
               "value, or drop -SkipPreview to write both Pages environments.")
    }
}

# Generate a 32-byte random hex token unless the caller supplied one.
# Uses .NET RandomNumberGenerator for cross-platform crypto-quality entropy
# (avoids dependency on `openssl` which isn't on Windows by default).
if ([string]::IsNullOrWhiteSpace($ExistingToken)) {
    # Subset/-SkipPreview footguns already rejected upfront (see guard above).
    $bytes = [byte[]]::new(32)
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
    $Token = -join ($bytes | ForEach-Object { $_.ToString('x2') })
} else {
    $Token = $ExistingToken
}

try {
    # ORDERING: Cloudflare Pages secrets are written BEFORE GitHub env
    # secrets. Pages secrets only take effect on the NEXT deploy, while
    # GitHub env secrets are consumed by the very next CI run. If we wrote
    # GitHub first and then `wrangler pages secret put` failed (auth /
    # network / CLI regression), CI would immediately start sending the new
    # token while the live Pages function still validates the old one —
    # the exact `403 test_mode_rejected` drift this script exists to
    # prevent. Failing on Pages BEFORE touching GitHub keeps both sides on
    # the old token until a human can investigate.

    # 1. Cloudflare Pages project secret. CF Pages has TWO environments:
    #    'production' (used by main-branch deploys) and 'preview' (used by
    #    every other branch, including `develop` and `release/*` in this
    #    repo). We set BOTH by default — setting only production after a
    #    rotation leaves non-prod deploys validating the old token while CI
    #    sends the new one (-> 403 test_mode_rejected on dev/staging).
    #
    # We pin Wrangler to the version this repo declares in package.json so
    # secret rotation is reproducible: a breaking change in a future
    # `wrangler@latest` (CLI rename, auth flow change, output format) won't
    # silently break the script even when nothing in this repo has changed.
    # Read the version from package.json (rather than hard-coding) so a
    # `wrangler` bump in package.json is the single source of truth.
    # Override with `$env:WRANGLER_VERSION` if you need to test a newer CLI.
    if ($env:WRANGLER_VERSION) {
        $WranglerVersion = $env:WRANGLER_VERSION
    } else {
        $pkgPath = Join-Path $PSScriptRoot '..' 'package.json'
        $pkg = Get-Content -Raw -Path $pkgPath | ConvertFrom-Json
        $rawWrangler = $pkg.devDependencies.wrangler
        if ([string]::IsNullOrWhiteSpace($rawWrangler)) {
            throw "Could not read devDependencies.wrangler from $pkgPath"
        }
        # Strip semver range prefixes (^, ~, >=, etc.) — wrangler@^4.86.0 -> 4.86.0
        $WranglerVersion = ($rawWrangler -replace '^[\^~><=\s]+', '').Trim()
    }
    $env:CLOUDFLARE_ACCOUNT_ID = $CfAccountId
    # Pass --env=production explicitly so the production write doesn't depend
    # on Wrangler's implicit default (mirrors the explicit --env=preview below).
    $Token | npx --yes wrangler@$WranglerVersion pages secret put E2E_TEST_MODE_TOKEN --project-name=$CfProject --env=production
    if ($LASTEXITCODE -ne 0) {
        throw "wrangler pages secret put (production) failed (exit $LASTEXITCODE)"
    }

    if (-not $SkipPreview) {
        $Token | npx --yes wrangler@$WranglerVersion pages secret put E2E_TEST_MODE_TOKEN --project-name=$CfProject --env=preview
        if ($LASTEXITCODE -ne 0) {
            throw "wrangler pages secret put (preview) failed (exit $LASTEXITCODE)"
        }
    }

    # 2. GitHub environment secrets — written AFTER Pages so a Pages-side
    # failure aborts before any GitHub state changes (see ORDERING note
    # above). NOTE: a failure HERE, after Pages succeeded, leaves Pages
    # holding the new token while one or more GitHub env secrets still
    # hold the old. That's still a drift state, but a recoverable one:
    # Pages secret values only go live on the next deploy, so as long as
    # no redeploy is triggered before this script is re-run successfully,
    # production traffic is unaffected. The `finally` block below does
    # NOT roll Pages back, because we don't have the old token value.
    # Use $ghEnv (not $env) as the loop variable so it doesn't shadow or get
    # confused with PowerShell's $env: environment-variable drive.
    foreach ($ghEnv in $Environments) {
        # gh reads the secret value from stdin when --body is omitted.
        $Token | gh secret set E2E_TEST_MODE_TOKEN --repo $Repo --env $ghEnv | Out-Null
        if ($LASTEXITCODE -ne 0) {
            throw "gh secret set failed for env=$ghEnv (exit $LASTEXITCODE) — Pages secrets were already updated; re-run the script after fixing the gh issue, BEFORE redeploying Pages."
        }
        Write-Host "✓ gh secret set on $Repo env=$ghEnv"
    }
}
finally {
    # Best-effort wipe so the token doesn't linger in the shell session.
    Remove-Variable -Name Token -ErrorAction SilentlyContinue
    Remove-Variable -Name bytes -ErrorAction SilentlyContinue
    [System.GC]::Collect() | Out-Null
}

Write-Host ""
Write-Host "Done. Trigger a redeploy so the Pages function picks up the new secret:"
Write-Host "  git commit --allow-empty -m 'chore: redeploy after secret rotation' && git push"
Write-Host ""
Write-Host "Or use workflow_dispatch — the CI workflow validates that target_env"
Write-Host "matches the ref, so pass --ref alongside -f target_env:"
Write-Host "  gh workflow run ci.yml --ref develop      -f target_env=dev"
Write-Host "  gh workflow run ci.yml --ref release/<x>  -f target_env=staging"
Write-Host "  gh workflow run ci.yml --ref main         -f target_env=prod"
