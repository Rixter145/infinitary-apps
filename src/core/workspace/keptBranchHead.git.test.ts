/**
 * The minute's look at each project's default branch, over real git. The
 * stated intent (a fix asked for after a trace of the running app, where the
 * look started git for every project each minute): git's answers are kept,
 * asked again only when something changed or on a slow clock, and the branch
 * and remote facts stay correct when they do change.
 *
 * Every expected commit is read by the test with git itself.
 */
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { appPathsFor } from "../paths";
import { KEPT_HEAD_MS, keptBranchHead } from "./keptBranchHead";
import { WorkspaceService } from "./workspaceService";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

vi.setConfig({ testTimeout: 20_000 });

const MINUTE = 60_000;

function git(dir: string, ...args: string[]): string {
  return execFileSync(
    "git",
    ["-C", dir, "-c", "user.name=Test", "-c", "user.email=test@localhost", ...args],
    { encoding: "utf8" },
  ).trim();
}

function commit(dir: string, message: string): string {
  git(dir, "commit", "--quiet", "--allow-empty", "-m", message);
  return git(dir, "rev-parse", "HEAD");
}

function folder(name: string): string {
  return scratchDir(`infinitary-kept-head-${name}-`);
}

/** A project's folder cloned from where it lives, and a teammate's clone of the same place. */
function cloned() {
  const host = folder("host");
  git(host, "init", "--quiet", "--bare", "--initial-branch=main");
  const clone = (name: string) => {
    const dir = join(folder(name), "repo");
    execFileSync("git", ["clone", "--quiet", host, dir], { stdio: "pipe" });
    return dir;
  };
  const teammate = clone("teammate");
  git(teammate, "checkout", "--quiet", "-B", "main");
  commit(teammate, "init");
  git(teammate, "push", "--quiet", "origin", "main");
  return { teammate, project: clone("project") };
}

/** A project's folder with no remote, on `branch`. */
function local(branch: string): string {
  const dir = folder(branch);
  git(dir, "init", "--quiet", `--initial-branch=${branch}`);
  commit(dir, "init");
  return dir;
}

/** The kept read over the app's real read of a default branch, counting how often git is asked. */
function looking(after: () => void = () => {}) {
  const workspace = new WorkspaceService(appPathsFor(folder("app")), { pool: false });
  const asked = { times: 0 };
  let now = 0;
  const head = keptBranchHead(
    async (repoDir, fetch) => {
      asked.times += 1;
      const { sha } = await workspace.dispatchBase(repoDir, "origin", { fetch });
      after();
      return sha;
    },
    () => now,
  );
  return {
    asked,
    /** The next minute's look. */
    look(repoDir: string) {
      now += MINUTE;
      return head(repoDir, false);
    },
    beforeRun: (repoDir: string) => head(repoDir, true),
    wait(ms: number) {
      now += ms;
    },
  };
}

describe("the minute's look at a default branch", () => {
  it("asks git nothing more while a repository stays as it was, until the slow clock", async () => {
    const { project } = cloned();
    const app = looking();
    const at = git(project, "rev-parse", "origin/main");
    for (let minute = 0; minute < KEPT_HEAD_MS / MINUTE; minute++)
      expect(await app.look(project)).toBe(at);
    expect(app.asked.times).toBe(1);
    expect(await app.look(project)).toBe(at);
    expect(app.asked.times).toBe(2);
  });

  it("asks git for each repository on its own", async () => {
    const first = local("main");
    const second = local("main");
    const app = looking();
    await app.look(first);
    await app.look(second);
    const moved = commit(second, "second moved");
    expect(await app.look(first)).toBe(git(first, "rev-parse", "main"));
    expect(await app.look(second)).toBe(moved);
    expect(app.asked.times).toBe(3);
  });

  it("sees a commit on the local branch, a fetch, packed refs and a branch deleted from them", async () => {
    const { project, teammate } = cloned();
    const app = looking();
    await app.look(project);

    const ahead = commit(project, "not pushed yet");
    expect(await app.look(project)).toBe(ahead);

    git(project, "reset", "--quiet", "--hard", "origin/main");
    const theirs = commit(teammate, "teammate's change");
    git(teammate, "push", "--quiet", "origin", "main");
    git(project, "fetch", "--quiet", "origin");
    expect(await app.look(project)).toBe(theirs);

    git(project, "merge", "--quiet", "--ff-only", "origin/main");
    const mine = commit(project, "packed");
    git(project, "pack-refs", "--all");
    expect(await app.look(project)).toBe(mine);
    git(project, "checkout", "--quiet", "--detach");
    // The branch is only in packed-refs now, so this rewrites that file alone.
    git(project, "branch", "--quiet", "-D", "main");
    expect(await app.look(project)).toBe(theirs);
  });

  it("sees where pushes go change, and the remote removed", async () => {
    const { project } = cloned();
    const app = looking();
    const ahead = commit(project, "not pushed yet");
    const theirs = git(project, "rev-parse", "origin/main");
    expect(await app.look(project)).toBe(ahead);

    // Pushes going elsewhere leave the local branch's commits out of the base.
    git(project, "config", "remote.origin.pushurl", folder("fork"));
    expect(await app.look(project)).toBe(theirs);
    git(project, "config", "--unset", "remote.origin.pushurl");
    expect(await app.look(project)).toBe(ahead);

    git(project, "config", "remote.origin.pushurl", folder("fork"));
    await app.look(project);
    git(project, "remote", "remove", "origin");
    expect(await app.look(project)).toBe(ahead);
  });

  it("sees the remote's default branch change, and the new one move", async () => {
    const { project, teammate } = cloned();
    git(teammate, "checkout", "--quiet", "-b", "release/next");
    const release = commit(teammate, "next release");
    git(teammate, "push", "--quiet", "origin", "release/next");
    git(project, "fetch", "--quiet", "origin");
    const app = looking();
    expect(await app.look(project)).toBe(git(project, "rev-parse", "origin/main"));

    git(project, "remote", "set-head", "origin", "release/next");
    expect(await app.look(project)).toBe(release);

    const later = commit(teammate, "release fix");
    git(teammate, "push", "--quiet", "origin", "release/next");
    git(project, "fetch", "--quiet", "origin");
    expect(await app.look(project)).toBe(later);
  });

  it("follows the checked-out branch where there is no main or master", async () => {
    const repo = local("trunk");
    const app = looking();
    await app.look(repo);
    const moved = commit(repo, "on trunk");
    expect(await app.look(repo)).toBe(moved);
    git(repo, "checkout", "--quiet", "-b", "other");
    const other = commit(repo, "on other");
    expect(await app.look(repo)).toBe(other);
  });

  it("sees master move in a project folder that is a linked working copy", async () => {
    const main = local("master");
    const linked = join(folder("linked"), "copy");
    git(main, "worktree", "add", "--quiet", "-b", "side", linked);
    const app = looking();
    await app.look(linked);
    const moved = commit(main, "on master");
    expect(await app.look(linked)).toBe(moved);
    expect(await app.look(linked)).toBe(moved);
    expect(app.asked.times).toBe(2);
  });

  it("asks where the project lives before a run, however little the folder changed", async () => {
    const { project, teammate } = cloned();
    const app = looking();
    await app.look(project);
    const theirs = commit(teammate, "merged on the host");
    git(teammate, "push", "--quiet", "origin", "main");
    expect(await app.beforeRun(project)).toBe(theirs);
    expect(await app.look(project)).toBe(theirs);
    expect(app.asked.times).toBe(3);
  });

  it("reads at the next look a change that landed while git was answering", async () => {
    const repo = local("main");
    let during: string | undefined;
    const app = looking(() => {
      during ??= commit(repo, "while git answered");
    });
    const before = git(repo, "rev-parse", "main");
    expect(await app.look(repo)).toBe(before);
    expect(await app.look(repo)).toBe(during);
  });
});
