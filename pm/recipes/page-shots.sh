#!/usr/bin/env bash
# Run the phone check and push its shots/*.png, alone, to the picture branch named
# in PM_RECIPE_BRANCH. Pictures from a failed check are pushed too, and the script
# then exits with the check's status. Runs from the root of a checkout.
set -euo pipefail

branch="${PM_RECIPE_BRANCH:-}"
if [ -z "$branch" ]; then
  echo "page-shots: PM_RECIPE_BRANCH is empty; refusing to run" >&2
  exit 2
fi
case "$branch" in
  shots/?*) ;;
  *)
    echo "page-shots: PM_RECIPE_BRANCH '$branch' does not start with shots/; refusing to run" >&2
    exit 2
    ;;
esac

# Pictures left by an earlier run must not be published as this run's.
rm -f shots/*.png

status=0
bash pm/recipes/phone-check.sh || status=$?

shopt -s nullglob
pictures=(shots/*.png)
if [ "${#pictures[@]}" -eq 0 ]; then
  echo "page-shots: the phone check made no pictures; nothing pushed" >&2
  if [ "$status" -eq 0 ]; then status=1; fi
  exit "$status"
fi

# Build a commit holding only the pictures without touching the checkout's
# branch or index, then force-push it to the picture branch.
entries=''
for picture in "${pictures[@]}"; do
  blob=$(git hash-object -w "$picture")
  entries+="100644 blob $blob"$'\t'"${picture#shots/}"$'\n'
done
shots_tree=$(printf '%s' "$entries" | git mktree)
root_tree=$(printf '040000 tree %s\tshots\n' "$shots_tree" | git mktree)
source_rev=$(git rev-parse --short HEAD)
commit=$(git -c user.name='fuible recipe' -c user.email=recipe@example.invalid \
  commit-tree "$root_tree" -m "page-shots: shots/*.png from $source_rev")

git push --force origin "$commit:refs/heads/$branch"
echo "pushed $commit (${#pictures[@]} pictures) to $branch"
exit "$status"
