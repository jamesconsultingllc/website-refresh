#!/usr/bin/env node
// Preflight for `npm run test:e2e:deployed`: ensure E2E_BASE_URL is set to a
// non-empty value after the same normalization Playwright applies at runtime.
//
// The normalization here MUST stay in sync with `normalizeBaseUrl` in
// features/e2e/env.ts. We don't import that module directly — env.ts is
// TypeScript and this preflight runs through plain `node` for portability
// across shells (Windows/macOS/Linux) without adding a tsx/ts-node dep. The
// logic is small and stable; if it changes there, change it here too.

function normalizeBaseUrl(raw) {
  if (raw == null) return undefined;
  const trimmed = raw.trim();
  let stripped = trimmed;
  while (stripped.endsWith("/")) stripped = stripped.slice(0, -1);
  return stripped.length > 0 ? stripped : undefined;
}

const normalized = normalizeBaseUrl(process.env.E2E_BASE_URL);
if (!normalized) {
  console.error(
    "E2E_BASE_URL is required for test:e2e:deployed " +
      "(must be non-empty after trim and strip-trailing-slash; matches " +
      "normalizeBaseUrl in features/e2e/env.ts).",
  );
  process.exit(1);
}
