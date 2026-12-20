# This fork's checks run on your computer

This fork has GitHub Actions turned off in its repository settings.
The files under `.github/workflows/` stay as they are, so a merge of a newer release brings no conflicts, and none of them runs.
Wherever another page says to start a workflow or wait for a pull request check, use this page instead.
Leave `git config infinitary.checks` unset, because `ci` sends checks to workflows that no longer run.

## Before each push

A pre-push hook runs `scripts/fork-pre-push.sh`, which refuses the push when either of these fails:

1. `node scripts/check-changed.ts`, the changed-files check (`pnpm check:changed`).
2. `node scripts/unit-repeats.ts --reach --base origin/main --run`, the tests the change edits and the tests that read the files it changes.

Both read the working copy, so push the branch you have checked out, after `pnpm install --frozen-lockfile`.

Git keeps hooks outside the repository, so install it once in each clone.
Its worktrees share it, and a checkout without the script pushes unchecked.

```sh
hook="$(git rev-parse --git-common-dir)/hooks/pre-push"
printf '%s\n' '#!/bin/sh' \
  'gate="$(git rev-parse --show-toplevel)/scripts/fork-pre-push.sh"' \
  '[ -f "$gate" ] || exit 0' \
  'exec sh "$gate" "$@"' > "$hook"
chmod +x "$hook"
```

Some unit tests expect macOS or Linux and fail on Windows without any change.
A change that reaches one of them is refused on Windows: run the same file on an unchanged checkout to tell such a failure from your own, and only then push with `git push --no-verify`.

## Before a merge

The hook leaves out the slower checks.
Run the ones your change touches:

| The change touches | Run |
| --- | --- |
| A merge of a newer release | `pnpm exec vitest run tests/fork-panel-sign-ins.test.ts`: a panel's Claude headings stay each account's sign-in email, never "Account 1/2/3". A release that rewrites `stampPanelAccountLabels`, `panelSignInNames` or `panelNamed` is resolved to keep the emails, then this test passes. |
| The renderer | `pnpm test --project browser` |
| The prompt, the first mate agent, card lint or cards (`replay-harness.md`) | `pnpm replay:gate` |
| The docs site | `pnpm --dir docs-site check` and `pnpm --dir docs-site test` |
| An end-to-end journey or what it covers | `pnpm test:e2e <spec>` |

## The Windows installer

On a Windows PC, with Node installed:

```sh
node scripts/fork-windows-installer.ts
```

It installs the dependencies, builds the app, packages the installer at the fork's own version (`alpha.md`, "Builds of its own"), checks that the packaged native addon loads, and prints the installer's path and SHA-256.
It empties `dist/` first.
The version counts commits since the newest release tag, so the clone needs its history and tags.
The installer is unsigned and nothing publishes it.

## Line endings on Windows

`.gitattributes` checks every file out with LF line endings, which the checks require.
A clone made before that rule keeps its CRLF files until Git writes them again.
With no uncommitted changes, this rewrites them:

```sh
git rm -rq --cached . && git reset -q --hard
```
