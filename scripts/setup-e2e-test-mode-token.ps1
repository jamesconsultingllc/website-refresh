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
  Cloudflare account id. Defaults to env var CF_ACCOUNT_ID.
  Run `npx wrangler whoami` to list available account ids.

.PARAMETER CfProject
  Cloudflare Pages project name. Defaults to env var CF_PROJECT.

.PARAMETER Environments
  GitHub environments to set the secret on. Default: dev, staging, prod.

.PARAMETER ExistingToken
  Reuse an existing token instead of generating a fresh one. Defaults to
  env var E2E_TEST_MODE_TOKEN if set.

.PARAMETER SkipPreview
  Skip setting the secret on the Cloudflare Pages 'preview' environment.
  The default is to set BOTH production and preview because branch deploys
  (`develop` -> dev alias, `release/*` -> staging alias) run on Cloudflare's
  preview environment, not production. Setting only production after a
  rotation will leave non-prod deploys validating the OLD token while CI
  sends the NEW one, which surfaces as `403 test_mode_rejected` in the
  deployed E2E runs until the preview secret catches up.

.EXAMPLE
  ./setup-e2e-test-mode-token.ps1 -Repo org/repo -CfAccountId abc123 -CfProject my-site

.EXAMPLE
  $env:REPO='org/repo'; $env:CF_ACCOUNT_ID='abc123'; $env:CF_PROJECT='my-site'
  ./setup-e2e-test-mode-token.ps1 -Environments dev

.NOTES
  Requires: gh CLI (authed), npx wrangler (authed against the CF account).
  Cross-platform: works on PowerShell 7+ on macOS, Linux, and Windows.
#>

[CmdletBinding()]
param(
    [string]$Repo = $env:REPO,
    [string]$CfAccountId = $env:CF_ACCOUNT_ID,
    [string]$CfProject = $env:CF_PROJECT,
    [string[]]$Environments = @('dev', 'staging', 'prod'),
    [string]$ExistingToken = $env:E2E_TEST_MODE_TOKEN,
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

# Generate a 32-byte random hex token unless the caller supplied one.
# Uses .NET RandomNumberGenerator for cross-platform crypto-quality entropy
# (avoids dependency on `openssl` which isn't on Windows by default).
if ([string]::IsNullOrWhiteSpace($ExistingToken)) {
    $bytes = [byte[]]::new(32)
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
    $Token = -join ($bytes | ForEach-Object { $_.ToString('x2') })
} else {
    $Token = $ExistingToken
}

try {
    # 1. GitHub environment secrets
    foreach ($env in $Environments) {
        # gh reads the secret value from stdin when --body is omitted.
        $Token | gh secret set E2E_TEST_MODE_TOKEN --repo $Repo --env $env | Out-Null
        if ($LASTEXITCODE -ne 0) {
            throw "gh secret set failed for env=$env (exit $LASTEXITCODE)"
        }
        Write-Host "✓ gh secret set on $Repo env=$env"
    }

    # 2. Cloudflare Pages project secret. CF Pages has TWO environments:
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
    # Override with `$env:WRANGLER_VERSION` if you need to test a newer CLI.
    $WranglerVersion = if ($env:WRANGLER_VERSION) { $env:WRANGLER_VERSION } else { '4.86.0' }
    $env:CLOUDFLARE_ACCOUNT_ID = $CfAccountId
    $Token | npx --yes wrangler@$WranglerVersion pages secret put E2E_TEST_MODE_TOKEN --project-name=$CfProject
    if ($LASTEXITCODE -ne 0) {
        throw "wrangler pages secret put (production) failed (exit $LASTEXITCODE)"
    }

    if (-not $SkipPreview) {
        $Token | npx --yes wrangler@$WranglerVersion pages secret put E2E_TEST_MODE_TOKEN --project-name=$CfProject --env=preview
        if ($LASTEXITCODE -ne 0) {
            throw "wrangler pages secret put (preview) failed (exit $LASTEXITCODE)"
        }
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
