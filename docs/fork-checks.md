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
| A merge of a newer release | `pnpm exec vitest run src/core/placed/loadLineOrder.test.ts`: a run still passes a first run in line wherever that run's whole booking fits beside it (`heavy-runs.md`, "Capacity and pressure"). |
| A merge of a newer release | `pnpm exec vitest run src/core/placed/schedulerSwitches.test.ts src/core/placed/loadLineScheduler.test.ts`: the heavy-run line stays switched on by default (`heavy-runs.md`, "When the scheduler is off"), and an empty first answer from a computer leaves its line on. A release that adds a switch that turns the line off by default is resolved to keep it on. |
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
The installer is unsigned; a fork release publishes it ("A fork release" below).

## A fork release

Each stable Infinitary release reaches this fork's Windows copies as a fork release, which they offer through Update and restart (`alpha.md`, "Builds of its own").
Alphas start no fork release.
A daily rule in `.infinitary/rules/upstream-stable-release.json` watches upstream for a newer stable release and files one merge task per release, whose plan ends with the release step below; the rule's text runs only once the captain's merge of it counts as theirs (`docs/project-files.md`, "Which text runs").

1. A newer stable release is merged into the fork, with the check in "Before a merge" above.
2. Once that merge is on main, on a Windows PC with Windows Sandbox turned on, from a clean checkout of main:

   ```sh
   node scripts/fork-release.ts
   ```

   It builds the installer ("The Windows installer" above), runs `tests/fork-panel-sign-ins.test.ts`, and runs the install test.
   It refuses a commit that is not on main and a version that is already the latest release.
3. The install test (`scripts/fork-install-test.ts`) opens Windows Sandbox with no network.
   There it installs the fork's latest release, opens it, and leaves a marker file in its data folder.
   It then installs the new installer over that release and opens it again.
   It passes only when each install leaves the right version, each window opens and keeps running, and the marker and the database are still there.
   With no earlier release, it installs the new one fresh and opens it twice.
   Its log, result and a picture after each launch go to `dist/fork-release/install-test/`.
4. The script writes `dist/fork-release/release.json`, naming the tag, the commit, the release text and the files in upload order.
   Publish them as a draft release, upload the installer and then `own-builds.json`, and publish the draft, which GitHub marks latest.

Windows Sandbox needs an administrator once, followed by a restart:

```powershell
Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -All
```

A copy installed before its version carried this reader takes the first fork release by hand.

## Line endings on Windows

`.gitattributes` checks every file out with LF line endings, which the checks require.
A clone made before that rule keeps its CRLF files until Git writes them again.
With no uncommitted changes, this rewrites them:

```sh
git rm -rq --cached . && git reset -q --hard
```
