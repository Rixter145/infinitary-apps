import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { SCHEDULER_FILE, SchedulerSwitches } from "./schedulerSwitches";

// The fork's rule (docs/fork-checks.md): the heavy-run line stays switched on by default, and only
// the captain's own click turns a computer's line off. A first answer from a computer never turns
// it off, so an update from a home whose file has no setting keeps every line on.

// A refused write, on every platform: POSIX permission bits do not stop a write on Windows, so the
// write itself is refused while `refuse.on` is set.
const refuse = vi.hoisted(() => ({ on: false }));
vi.mock("node:fs/promises", async (original) => {
  const real = await original<typeof import("node:fs/promises")>();
  return {
    ...real,
    writeFile: (...args: Parameters<typeof real.writeFile>) =>
      refuse.on ? Promise.reject(new Error("the disk refused the write")) : real.writeFile(...args),
  };
});

const open = (
  folder: string,
  given: { homeBusy?: boolean; computers?: string[] } = {},
): Promise<SchedulerSwitches> =>
  SchedulerSwitches.open({
    path: join(folder, "load", SCHEDULER_FILE),
    homeBusy: () => given.homeBusy ?? false,
    computers: () => given.computers ?? [],
  });

describe("the System resource scheduler switches", () => {
  it("reads on everywhere on a fresh install, where no line holds a run", async () => {
    const switches = await open(scratchDir("scheduler-fresh-"));
    expect(switches.isOn(null)).toBe(true);
    expect(switches.isOn("mini")).toBe(true);
  });

  it("a computer never set is on", async () => {
    const switches = await open(scratchDir("scheduler-never-set-"), { computers: ["mini"] });
    expect([switches.isOn(null), switches.isOn("mini"), switches.isOn("other")]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it("the update from a file without the setting is on", async () => {
    const folder = scratchDir("scheduler-no-setting-");
    mkdirSync(join(folder, "load"), { recursive: true });
    writeFileSync(
      join(folder, "load", SCHEDULER_FILE),
      JSON.stringify({ version: 1, on: { other: false }, undecided: [] }),
    );
    const switches = await open(folder);
    expect([switches.isOn(null), switches.isOn("mini")]).toEqual([true, true]);
  });

  it("keeps the home's own line on at the update when it holds a run, recorded as set", async () => {
    const folder = scratchDir("scheduler-busy-");
    expect((await open(folder, { homeBusy: true })).isOn(null)).toBe(true);
    // Recorded: a later open with nothing in the line keeps it on.
    expect((await open(folder, { homeBusy: false })).isOn(null)).toBe(true);
  });

  it("hears the first line answer of an existing work computer once, and an empty answer leaves its line on", async () => {
    const folder = scratchDir("scheduler-computers-");
    const switches = await open(folder, { computers: ["busy", "idle"] });
    expect(switches.undecided("idle")).toBe(true);
    expect(switches.isOn("busy")).toBe(true);
    expect(switches.isOn("idle")).toBe(true);
    expect(switches.heard("busy", true)).toBe(true);
    // A first answer that lists no run never turns the line off.
    expect(switches.heard("idle", false)).toBe(true);
    expect(switches.heard("idle", true)).toBe(false);
    expect([switches.isOn("busy"), switches.isOn("idle")]).toEqual([true, true]);
    await switches.written();
    const again = await open(folder);
    expect([again.isOn("busy"), again.isOn("idle"), again.undecided("busy")]).toEqual([
      true,
      true,
      false,
    ]);
    expect(JSON.parse(readFileSync(join(folder, "load", SCHEDULER_FILE), "utf8")).on.idle).not.toBe(
      false,
    );
  });

  it("keeps an explicit off across a restart and a later answer", async () => {
    const folder = scratchDir("scheduler-explicit-off-");
    const switches = await open(folder, { computers: ["mini"] });
    expect(await switches.set("mini", false)).toBe(true);
    expect(switches.heard("mini", true)).toBe(false);
    await switches.written();
    const again = await open(folder);
    expect([again.isOn("mini"), again.undecided("mini")]).toEqual([false, false]);
  });

  it("keeps the captain's click across a restart, and a click decides an undecided computer", async () => {
    const folder = scratchDir("scheduler-set-");
    const switches = await open(folder, { computers: ["mini"] });
    expect(await switches.set("mini", false)).toBe(true);
    expect(await switches.set(null, true)).toBe(true);
    expect(switches.heard("mini", true)).toBe(false);
    await switches.written();
    const again = await open(folder);
    expect([again.isOn(null), again.isOn("mini")]).toEqual([true, false]);
  });

  it("grants the load command on an older computer only while its switch is on", async () => {
    const switches = await open(scratchDir("scheduler-grant-"));
    // An older computer never hears the switch; its line is on by default, so its tasks get the command.
    expect(switches.grantsLoad("old", false)).toBe(true);
    await switches.set("old", false);
    expect(switches.grantsLoad("old", false)).toBe(false);
    await switches.set("old", true);
    expect(switches.grantsLoad("old", false)).toBe(true);
    // One that hears the switch keeps the command for cancel, on or off.
    expect(switches.grantsLoad("new", true)).toBe(true);
  });

  it("keeps every line on and turns nothing while its file cannot be read, leaving the file as it is", async () => {
    const folder = scratchDir("scheduler-unreadable-");
    await open(folder);
    const path = join(folder, "load", SCHEDULER_FILE);
    writeFileSync(path, "{ not json");
    const switches = await open(folder);
    expect([switches.isOn(null), switches.isOn("mini"), switches.canTurn()]).toEqual([
      true,
      true,
      false,
    ]);
    expect(await switches.set(null, false)).toBe(false);
    await switches.written();
    expect(readFileSync(path, "utf8")).toBe("{ not json");
  });

  // A disk or permission fault on the first mate's computer: its `load` folder refuses writes.
  it("opens with the switches in memory when its first write fails, so the first mate's computer still starts", async () => {
    const folder = scratchDir("scheduler-first-write-");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    refuse.on = true;
    try {
      const switches = await open(folder, { homeBusy: true });
      expect(switches.isOn(null)).toBe(true);
      expect(warn).toHaveBeenCalled();
    } finally {
      refuse.on = false;
      warn.mockRestore();
    }
  });

  it("puts a click back as it was when its write fails, and says so", async () => {
    const folder = scratchDir("scheduler-set-fails-");
    const switches = await open(folder);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    refuse.on = true;
    try {
      await expect(switches.set(null, false)).rejects.toThrow();
      expect(switches.isOn(null)).toBe(true);
    } finally {
      refuse.on = false;
      warn.mockRestore();
    }
    expect(await switches.set(null, false)).toBe(true);
    expect((await open(folder)).isOn(null)).toBe(false);
  });
});
