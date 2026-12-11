import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { pnpmExec } from "../scripts/pnpm-exec.ts";

// The local checks must run on Windows (docs/fork-checks.md), where Node
// refuses to start pnpm's .cmd shim and `pnpm check:changed` stopped at
// "spawn pnpm ENOENT".
describe("the local checks' tools on Windows", () => {
  it.each([
    ["biome", /^Version: \d+\.\d+\.\d+/],
    ["eslint", /^v\d+\.\d+\.\d+/],
    ["vitest", /^vitest\/\d+\.\d+\.\d+/],
  ])("starts %s without pnpm", (tool, version) => {
    const [command, args] = pnpmExec("pnpm", ["exec", tool, "--version"], "win32");
    const result = spawnSync(command, args, { encoding: "utf8" });
    expect(result.stdout).toMatch(version);
    expect(result.status).toBe(0);
  });

  it("leaves the command to pnpm on other systems", () => {
    expect(pnpmExec("pnpm", ["exec", "biome", "lint"], "linux")).toEqual([
      "pnpm",
      ["exec", "biome", "lint"],
    ]);
  });
});
