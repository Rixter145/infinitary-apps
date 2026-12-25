import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { devNull } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isWithin, samePath } from "./paths.mjs";

/**
 * Git reading a folder an agent left behind: no prompt that could hang an
 * unattended run, and no hook or file monitor the folder's own config could
 * start.
 */
function git(dir, args, input) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" };
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"]) {
    delete env[name];
  }
  const run = spawnSync(
    "git",
    [
      "--no-optional-locks",
      "-c",
      "core.fsmonitor=false",
      "-c",
      `core.hooksPath=${devNull}`,
      "-C",
      dir,
      ...args,
    ],
    { encoding: "utf8", env, input, timeout: 120_000, maxBuffer: 64 * 1024 * 1024 },
  );
  return { ok: run.status === 0, out: (run.stdout ?? "").replace(/\n$/, "") };
}

const lines = (text) => (text ? text.split("\n") : []);

/** Whether a tracked file of `repository`, so its content is in Git's history. */
export const isTracked = (repository, path) =>
  git(repository, ["ls-files", "--error-unmatch", "--", path]).ok;

/** The folder a remote on this computer's own disks names, or null for a network one. */
function localRemote(url, dir) {
  if (url.startsWith("file:")) return fileURLToPath(url);
  if (/^[a-z][\w+.-]+:\/\//i.test(url) || /^[\w.-]+@[\w.-]+:|^[\w.-]{2,}:(?![\\/])/.test(url)) {
    return null;
  }
  return resolve(dir, url);
}

/**
 * The commits the remotes hold now, asked of each remote itself, so a stale
 * remote-tracking ref never vouches for a commit. `fetch` brings the objects
 * in first; a listing run writes nothing, and reads an unfetched tip as absent.
 */
function remoteTips(dir, { temporary, fetch }) {
  const remotes = lines(git(dir, ["remote"]).out);
  if (remotes.length === 0) return { reason: "has no remote" };
  const tips = new Set();
  let answered = false;
  for (const remote of remotes) {
    const url = git(dir, ["remote", "get-url", remote]);
    if (!url.ok) continue;
    const local = localRemote(url.out, dir);
    // A copy of the commits inside a folder that may itself be cleaned up saves nothing.
    if (local && temporary.some((folder) => isWithin(folder, local))) continue;
    if (fetch) git(dir, ["fetch", "--quiet", "--no-tags", remote]);
    const listed = git(dir, ["ls-remote", "--quiet", remote]);
    if (!listed.ok) continue;
    answered = true;
    for (const line of lines(listed.out)) tips.add(line.split("\t")[0]);
  }
  if (!answered) return { reason: "no remote could be asked what it holds" };
  const asked = [...tips].map((oid) => `${oid}^{commit}\n`).join("");
  const held = git(dir, ["cat-file", "--batch-check"], asked);
  if (!held.ok) return { reason: "Git cannot read the commits the remote holds" };
  return { tips: lines(held.out).flatMap((line) => /^(\w+) commit /.exec(line)?.[1] ?? []) };
}

const UNFINISHED = [
  "rebase-merge",
  "rebase-apply",
  "MERGE_HEAD",
  "CHERRY_PICK_HEAD",
  "REVERT_HEAD",
  "BISECT_LOG",
];

/**
 * Why removing the working copy at `dir`, part of the folder `candidate`,
 * would lose work, or null when all of it is committed and on a remote.
 */
export function unsavedReason(dir, { candidate, temporary, fetch }) {
  const where = git(dir, [
    "rev-parse",
    "--path-format=absolute",
    "--show-toplevel",
    "--git-dir",
    "--git-common-dir",
  ]);
  const [top, gitDir, commonDir] = lines(where.out);
  // A broken `.git` makes git answer for a repository further up instead.
  if (!where.ok || !samePath(top, dir)) return "Git cannot read this copy";
  const linked = !samePath(gitDir, commonDir);
  const status = git(dir, [
    "status",
    "--porcelain",
    "--untracked-files=all",
    "--ignore-submodules=none",
  ]);
  if (!status.ok) return "Git cannot read this copy's changes";
  if (status.out) return "has uncommitted or untracked files";
  const flagged = git(dir, ["ls-files", "-v"]);
  if (!flagged.ok || lines(flagged.out).some((line) => /^[a-zS] /.test(line))) {
    return "has files Git is told not to check for changes";
  }
  if (UNFINISHED.some((name) => existsSync(join(gitDir, name)))) {
    return "has a rebase, merge or bisect in progress";
  }
  const stashes = git(dir, ["stash", "list", "--format=%gs"]);
  if (!stashes.ok) return "Git cannot read this copy's stashes";
  const branch = git(dir, ["symbolic-ref", "--quiet", "--short", "HEAD"]).out || "(no branch)";
  // A linked copy's stashes stay in the shared repository; only its own branch's count.
  const own = lines(stashes.out).filter(
    (subject) =>
      !linked || subject.startsWith(`WIP on ${branch}:`) || subject.startsWith(`On ${branch}:`),
  );
  if (own.length > 0) return "has stashed work";
  if (!linked) {
    const trees = git(dir, ["worktree", "list", "--porcelain"]);
    const paths = lines(trees.out).filter((line) => line.startsWith("worktree "));
    if (!trees.ok || paths.some((line) => !isWithin(candidate, line.slice("worktree ".length)))) {
      return "other working copies depend on it";
    }
  }
  const remote = remoteTips(dir, { temporary, fetch });
  if (remote.reason) return remote.reason;
  const refs = linked
    ? ["HEAD"]
    : ["--exclude=refs/remotes/*", "--exclude=refs/stash", "--all", "HEAD"];
  const held = remote.tips.map((oid) => `^${oid}\n`).join("");
  const unpushed = git(dir, ["rev-list", "--count", "--stdin", ...refs], held);
  if (!unpushed.ok) return "Git cannot compare its commits with the remote";
  if (unpushed.out !== "0") return `has ${unpushed.out} commits that are on no remote`;
  return null;
}

/**
 * The entry a linked working copy holds in its repository. Read before the
 * copy goes, and removed after it, so only this copy's entry is dropped:
 * `git worktree prune` would also drop copies on a drive that is not mounted.
 */
export function worktreeEntry(dir, original = dir) {
  let pointer;
  try {
    pointer = readFileSync(join(dir, ".git"), "utf8");
  } catch {
    return null;
  }
  const named = /^gitdir: (.+)$/m.exec(pointer)?.[1];
  if (!named) return null;
  const entry = resolve(dir, named.trim());
  if (!/[\\/]worktrees$/.test(dirname(entry))) return null;
  try {
    const back = readFileSync(join(entry, "gitdir"), "utf8").trim();
    const named = dirname(resolve(entry, back));
    return samePath(named, dir) || samePath(named, original) ? entry : null;
  } catch {
    return null;
  }
}

export const removeWorktreeEntry = (entry) => rmSync(entry, { recursive: true, force: true });
