# Plans which Cloudflare Pages deployments to delete (prune-pages-deployments.yml).
#
# Input:
#   {
#     deployments: [...],        # Cloudflare list-deployments results
#     branches: ["main", ...],   # branches that exist in the GitHub repo
#     open_pr_branches: [...],   # head branches of open same-repo PRs
#     canonical: "<id>",         # live production deployment, never deleted
#     production_branch: "main",
#     keep_production: 5         # newest successful production deploys kept
#   }
# Output: [{ id, branch, reason }] for every deployment to delete.
#
# Rules, per branch (newest first):
#   - branch no longer in the repo, or not one that keeps deployments (the
#     production branch, develop, release/*, or the head of an open PR):
#     delete all of its deployments;
#   - production branch: keep everything up to the newest `keep_production`
#     successful deploys (rollback targets), delete older ones;
#   - develop, release/* and open PR heads: keep everything
#     up to its newest successful deploy, delete older ones.
# Deployments without branch metadata are left alone.

def branch: .deployment_trigger.metadata.branch // null;
def succeeded: (.latest_stage.name == "deploy" and .latest_stage.status == "success");
def retained($in):
  . as $b
  | $b == $in.production_branch or $b == "develop" or ($b | startswith("release/"))
    or any(($in.open_pr_branches // [])[]; . == $b);

. as $in
| [ $in.deployments[] | select(branch != null) ]
| group_by(branch)
| map(
    (sort_by(.created_on) | reverse) as $ds
    | ($ds[0] | branch) as $b
    | if any($in.branches[]; . == $b) | not then
        $ds | map({ id, branch: $b, reason: "branch deleted" })
      elif ($b | retained($in) | not) then
        $ds | map({ id, branch: $b, reason: "no open PR" })
      else
        (if $b == $in.production_branch then $in.keep_production else 1 end) as $keep
        | [ range(0; $ds | length) | select($ds[.] | succeeded) ] as $ok
        | if ($ok | length) < $keep then []
          else
            $ds[($ok[$keep - 1] + 1):]
            | map({ id, branch: $b, reason: "older than the newest \($keep) successful" })
          end
      end
  )
| flatten
| map(select(.id != $in.canonical))
