// Plans which Cloudflare Pages deployments to delete
// (.github/workflows/prune-pages-deployments.yml).
//
// Input (JSON on stdin when run as a script, or the argument to plan()):
//   {
//     deployments: [...],        // Cloudflare list-deployments results
//     branches: ["main", ...],   // branches that exist in the GitHub repo
//     open_pr_branches: [...],   // head branches of open same-repo PRs
//     canonical: "<id>",         // live production deployment, never deleted
//     production_branch: "main",
//     keep_production: 5         // newest successful production deploys kept
//   }
// Output: [{ id, branch, reason }] for every deployment to delete.
//
// Rules, per branch (newest first):
//   - branch no longer in the repo, or not one that keeps deployments (the
//     production branch, develop, release/*, or the head of an open PR):
//     delete all of its deployments;
//   - production branch: keep everything up to the newest `keep_production`
//     successful deploys (rollback targets), delete older ones;
//   - develop, release/* and open PR heads: keep everything up to its newest
//     successful deploy, delete older ones.
// Deployments without branch metadata are left alone.

const branchOf = (d) => d?.deployment_trigger?.metadata?.branch ?? null;
const succeeded = (d) => d?.latest_stage?.name === "deploy" && d?.latest_stage?.status === "success";

export function plan(input) {
  const branches = new Set(input.branches);
  const openPrs = new Set(input.open_pr_branches ?? []);
  const retained = (b) =>
    b === input.production_branch || b === "develop" || b.startsWith("release/") || openPrs.has(b);

  const byBranch = new Map();
  for (const d of input.deployments) {
    const b = branchOf(d);
    if (b === null) continue;
    if (!byBranch.has(b)) byBranch.set(b, []);
    byBranch.get(b).push(d);
  }

  const out = [];
  for (const [b, list] of byBranch) {
    const ds = [...list].sort((x, y) => String(y.created_on).localeCompare(String(x.created_on)));
    if (!branches.has(b)) {
      for (const d of ds) out.push({ id: d.id, branch: b, reason: "branch deleted" });
      continue;
    }
    if (!retained(b)) {
      for (const d of ds) out.push({ id: d.id, branch: b, reason: "no open PR" });
      continue;
    }
    const keep = b === input.production_branch ? input.keep_production : 1;
    let seen = 0;
    let cut = -1;
    for (let i = 0; i < ds.length; i++) {
      if (succeeded(ds[i]) && ++seen === keep) {
        cut = i;
        break;
      }
    }
    if (cut === -1) continue; // fewer successful deploys than `keep`: keep all
    for (const d of ds.slice(cut + 1)) {
      out.push({ id: d.id, branch: b, reason: `older than the newest ${keep} successful` });
    }
  }
  return out.filter((d) => d.id !== input.canonical);
}

// Script mode: read the input JSON on stdin, print the plan as JSON.
if (import.meta.url === `file://${process.argv[1]}`) {
  let raw = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) raw += chunk;
  process.stdout.write(JSON.stringify(plan(JSON.parse(raw))));
}
