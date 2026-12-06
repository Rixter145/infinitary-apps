import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { hostEnv } from "../src/core/hostEnv";
import { scratchDir } from "./helpers/scratchDirs";

// Twenty real git commands and the script: 1.4 s at its fastest on a Windows PC (docs/test-cohorts.md, "Budgets").
vi.setConfig({ testTimeout: 10_000 });

const SCRIPT = join(import.meta.dirname, "..", "scripts", "own-version.ts");

// A by-hand Windows build outside the release source's project is labelled
// X.Y.Z-own.N (docs/alpha.md, "Builds of its own").
describe("the version a build of its own carries", () => {
  it("names the newest stable release its commit holds and counts its own first-parent commits since", () => {
    const repo = scratchDir("infinitary-own-version-");
    const env = { ...hostEnv(), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
    const git = (...args: string[]) =>
      execFileSync(
        "git",
        ["-c", "user.name=Stand-in", "-c", "user.email=stand-in@example.com", ...args],
        { cwd: repo, env, encoding: "utf8" },
      );
    const commit = (message: string) => git("commit", "--quiet", "--allow-empty", "-m", message);
    git("init", "--quiet", "--initial-branch=main");
    commit("release 0.8.14");
    git("tag", "v0.8.14");
    commit("release 0.8.15-alpha.1");
    git("tag", "v0.8.15-alpha.1");
    commit("release 0.8.15");
    git("tag", "v0.8.15");
    // A side line of three commits, merged: one commit on the first-parent line.
    git("checkout", "--quiet", "-b", "side");
    commit("side one");
    commit("side two");
    commit("side three");
    git("checkout", "--quiet", "main");
    git("merge", "--quiet", "--no-ff", "-m", "merge side", "side");
    commit("own change");
    // A newer prerelease tag is no stable base.
    git("tag", "v0.8.16-alpha.1");

    const version = execFileSync(process.execPath, [SCRIPT], { cwd: repo, env, encoding: "utf8" });

    expect(version.trim()).toBe("0.8.15-own.2");
  });
});
