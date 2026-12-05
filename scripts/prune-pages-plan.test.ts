/**
 * Pruning rules for Cloudflare Pages deployments
 * (scripts/prune-pages-plan.jq, run by prune-pages-deployments.yml).
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import path from "node:path";

const PLAN = path.resolve(__dirname, "prune-pages-plan.jq");

type Dep = { id: string; branch: string | null; t: number; ok?: boolean };

const dep = ({ id, branch, t, ok = true }: Dep) => ({
  id,
  created_on: new Date(Date.UTC(2026, 0, 1, 0, t)).toISOString(),
  deployment_trigger: { metadata: branch === null ? {} : { branch } },
  latest_stage: { name: "deploy", status: ok ? "success" : "failure" },
});

function plan(deps: Dep[], branches: string[], canonical = "", keepProduction = 5, openPrBranches: string[] = []) {
  const input = JSON.stringify({
    deployments: deps.map(dep),
    branches,
    open_pr_branches: openPrBranches,
    canonical,
    production_branch: "main",
    keep_production: keepProduction,
  });
  const out = execFileSync("jq", ["-c", "-f", PLAN], { input, encoding: "utf8" });
  return (JSON.parse(out) as { id: string }[]).map((d) => d.id).sort();
}

describe("prune-pages-plan.jq", () => {
  it("keeps only the latest develop deployment", () => {
    const deps = [1, 2, 3].map((t) => ({ id: `d${t}`, branch: "develop", t }));
    expect(plan(deps, ["main", "develop"])).toEqual(["d1", "d2"]);
  });

  it("keeps newer failed deploys and the latest successful one behind them", () => {
    const deps = [
      { id: "d1", branch: "develop", t: 1 },
      { id: "d2", branch: "develop", t: 2 },
      { id: "d3", branch: "develop", t: 3, ok: false },
    ];
    expect(plan(deps, ["main", "develop"])).toEqual(["d1"]);
  });

  it("keeps the newest N successful production deploys for rollback", () => {
    const deps = [1, 2, 3, 4].map((t) => ({ id: `p${t}`, branch: "main", t }));
    expect(plan(deps, ["main"], "p4", 2)).toEqual(["p1", "p2"]);
  });

  it("deletes every deployment of a branch that no longer exists", () => {
    const deps = [
      { id: "c1", branch: "claude/old", t: 1 },
      { id: "c2", branch: "claude/old", t: 2 },
      { id: "m1", branch: "main", t: 3 },
    ];
    expect(plan(deps, ["main", "develop"], "m1")).toEqual(["c1", "c2"]);
  });

  it("keeps the latest deployment of a branch with an open PR", () => {
    const deps = [
      { id: "f1", branch: "feature/x", t: 1 },
      { id: "f2", branch: "feature/x", t: 2 },
    ];
    expect(plan(deps, ["main", "feature/x"], "", 5, ["feature/x"])).toEqual(["f1"]);
  });

  it("deletes every deployment of an existing branch with no open PR", () => {
    const deps = [
      { id: "c1", branch: "claude/old", t: 1 },
      { id: "c2", branch: "claude/old", t: 2 },
    ];
    expect(plan(deps, ["main", "claude/old"])).toEqual(["c1", "c2"]);
  });

  it("keeps the latest deployment of a release branch", () => {
    const deps = [
      { id: "r1", branch: "release/1.5.0", t: 1 },
      { id: "r2", branch: "release/1.5.0", t: 2 },
    ];
    expect(plan(deps, ["main", "release/1.5.0"])).toEqual(["r1"]);
  });

  it("never deletes the live production deployment", () => {
    const deps = [
      { id: "p1", branch: "main", t: 1 },
      { id: "p2", branch: "main", t: 2 },
    ];
    // Even with keep 1, p1 stays because it is the canonical (rolled back to).
    expect(plan(deps, ["main"], "p1", 1)).toEqual([]);
  });

  it("leaves deployments without branch metadata alone", () => {
    expect(plan([{ id: "x", branch: null, t: 1 }], ["main"])).toEqual([]);
  });

  it("deletes nothing when a branch has no successful deploy", () => {
    const deps = [
      { id: "d1", branch: "develop", t: 1, ok: false },
      { id: "d2", branch: "develop", t: 2, ok: false },
    ];
    expect(plan(deps, ["main", "develop"])).toEqual([]);
  });
});
