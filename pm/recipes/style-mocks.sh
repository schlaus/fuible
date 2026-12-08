#!/usr/bin/env bash
# Photograph the three 1950s mock pages and push shots/mock-*.png, alone, to the
# picture branch named in PM_RECIPE_BRANCH. Nothing is pushed if any picture
# fails its checks. Runs from the root of a checkout.
set -euo pipefail

branch="${PM_RECIPE_BRANCH:-}"
if [ -z "$branch" ]; then
  echo "style-mocks: PM_RECIPE_BRANCH is empty; refusing to run" >&2
  exit 2
fi
case "$branch" in
  shots/?*) ;;
  *)
    echo "style-mocks: PM_RECIPE_BRANCH '$branch' does not start with shots/; refusing to run" >&2
    exit 2
    ;;
esac

# Pictures left by an earlier run must not be published as this run's.
rm -f shots/mock-*.png

python3 -c 'import importlib.metadata as m; print("playwright", m.version("playwright"))'
PYTHONDONTWRITEBYTECODE=1 python3 pm/recipes/style-mocks.py

# Build a commit holding only the three pictures without touching the checkout's
# branch or index, then force-push it to the picture branch.
entries=''
for name in advert diner gadget; do
  blob=$(git hash-object -w "shots/mock-$name.png")
  entries+="100644 blob $blob"$'\t'"mock-$name.png"$'\n'
done
shots_tree=$(printf '%s' "$entries" | git mktree)
root_tree=$(printf '040000 tree %s\tshots\n' "$shots_tree" | git mktree)
source_rev=$(git rev-parse --short HEAD)
commit=$(git -c user.name='fuible recipe' -c user.email=recipe@example.invalid \
  commit-tree "$root_tree" -m "style-mocks: shots/mock-*.png from $source_rev")

git push --force origin "$commit:refs/heads/$branch"
echo "pushed $commit to $branch"
