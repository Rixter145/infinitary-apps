#!/bin/sh
# This fork runs no GitHub Actions, so these checks are what stands between a
# change and its push (docs/fork-checks.md). The untracked .git/hooks/pre-push
# calls this file with the refs git hands a pre-push hook on standard input:
# "<local ref> <local commit> <remote ref> <remote commit>".
set -eu

pushes=
while read -r _ commit _ _; do
  # Deleting a branch names an all-zero commit and has nothing to check.
  case $commit in
    *[!0]*) pushes=yes ;;
  esac
done
[ -n "$pushes" ] || exit 0

cd "$(git rev-parse --show-toplevel)"
# git runs a hook with its own repository named in the environment, which every
# test that makes a scratch repository would then write into instead. Tests
# whose commits check their own author need those names cleared too.
unset $(git rev-parse --local-env-vars) \
  GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_AUTHOR_DATE \
  GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL GIT_COMMITTER_DATE

node scripts/check-changed.ts
node scripts/unit-repeats.ts --reach --base origin/main --run
