#!/usr/bin/env bash
# Render site/svg/fuible-logo.svg to shots/logo.png and push it, alone, to the
# picture branch named in PM_RECIPE_BRANCH. Runs from the root of a checkout.
set -euo pipefail

branch="${PM_RECIPE_BRANCH:-}"
if [ -z "$branch" ]; then
  echo "logo-render: PM_RECIPE_BRANCH is empty; refusing to run" >&2
  exit 2
fi
case "$branch" in
  shots/?*) ;;
  *)
    echo "logo-render: PM_RECIPE_BRANCH '$branch' does not start with shots/; refusing to run" >&2
    exit 2
    ;;
esac

python3 -c 'import importlib.metadata as m; print("playwright", m.version("playwright"))'
PYTHONDONTWRITEBYTECODE=1 python3 pm/recipes/logo-render.py

# Build a commit holding only shots/logo.png without touching the checkout's
# branch, index or working tree, then force-push it to the picture branch.
blob=$(git hash-object -w shots/logo.png)
shots_tree=$(printf '100644 blob %s\tlogo.png\n' "$blob" | git mktree)
root_tree=$(printf '040000 tree %s\tshots\n' "$shots_tree" | git mktree)
source_rev=$(git rev-parse --short HEAD)
commit=$(git -c user.name='fuible recipe' -c user.email=recipe@example.invalid \
  commit-tree "$root_tree" -m "logo-render: shots/logo.png from $source_rev")

git push --force origin "$commit:refs/heads/$branch"
echo "pushed $commit to $branch"
