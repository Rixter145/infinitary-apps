import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Idle, Presence } from "@shared/channels/shell";
import { type CrewCapSetting, DEFAULT_CREW_CAP } from "@shared/crewCap";
import { afterEach, describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { CrewCap, CrewCapFile, FollowedShare, usingComputer } from "./crewCap";

/**
 * The approved lag plan's processor limit: crew work is capped at the chosen
 * share while the person uses a Windows PC (a key or mouse move in the last
 * 2 minutes, unlocked, screen on), and uncapped at lock, screen off or 2
 * minutes without input. The numbers are a 24-processor PC at the plan's
 * recommended half.
 */

const here: Presence = { away: false, watched: true };
const away: Presence = { away: true, watched: true };

describe("whether the person is using the computer", () => {
  it.each([
    ["a key 5 seconds ago", here, 5, true],
    ["a key 119 seconds ago", here, 119, true],
    ["no input for 2 minutes", here, 120, false],
    ["a locked or dark screen, just after a key", away, 0, false],
    ["a computer whose presence cannot be watched", { away: false, watched: false }, 0, false],
  ] as const)("reads %s", (_case, presence, seconds, using) => {
    expect(usingComputer(presence, { seconds })).toBe(using);
  });
});

const caps: CrewCap[] = [];
afterEach(() => {
  for (const cap of caps.splice(0)) cap.dispose();
  vi.useRealTimers();
});

function fixture(setting: CrewCapSetting = DEFAULT_CREW_CAP) {
  vi.useFakeTimers();
  const state = {
    presence: here,
    idle: { seconds: 3 } as Idle,
    setting,
    usedMs: 0,
    /** Processors the crew's programs keep busy. */
    busy: 0,
    refuse: false,
    now: 0,
  };
  let listener: (presence: Presence) => void = () => {};
  const held: (number | null)[] = [];
  const changed = vi.fn();
  const cap = new CrewCap({
    job: {
      cap: (share) => {
        if (state.refuse) return false;
        held.push(share);
        return true;
      },
      usedMs: () => state.usedMs,
    },
    presence: {
      presence: () => state.presence,
      idle: () => state.idle,
      listen: (next) => {
        listener = next;
        return () => {
          listener = () => {};
        };
      },
    },
    processors: 24,
    setting: () => state.setting,
    changed,
    now: () => state.now,
  });
  caps.push(cap);
  return {
    cap,
    state,
    held,
    changed,
    turn: (presence: Presence) => {
      state.presence = presence;
      listener(presence);
    },
    seconds: async (count: number) => {
      for (let second = 0; second < count; second += 1) {
        state.now += 1_000;
        state.usedMs += state.busy * 1_000;
        await vi.advanceTimersByTimeAsync(1_000);
      }
    },
  };
}

describe("the crew's processor cap", () => {
  it("holds while the person types, clears at lock and returns at unlock", () => {
    const f = fixture();
    f.cap.start();
    expect(f.held).toEqual([50]);
    f.turn(away);
    expect(f.held).toEqual([50, null]);
    f.turn(here);
    expect(f.held).toEqual([50, null, 50]);
    expect(f.changed).toHaveBeenCalledTimes(3);
  });

  it("clears after 2 minutes without input and returns within 2 seconds of input", async () => {
    const f = fixture();
    f.cap.start();
    f.state.idle = { seconds: 120 };
    await f.seconds(1);
    expect(f.held).toEqual([50, null]);
    f.state.idle = { seconds: 0 };
    await f.seconds(2);
    expect(f.held).toEqual([50, null, 50]);
  });

  it("follows the saved switch and share", () => {
    const f = fixture({ on: false, share: 50 });
    f.cap.start();
    expect(f.held).toEqual([]);
    f.state.setting = { on: true, share: 25 };
    f.cap.read();
    expect(f.held).toEqual([25]);
    f.state.setting = { on: false, share: 25 };
    f.cap.read();
    expect(f.held).toEqual([25, null]);
  });

  it("asks again at the next reading when Windows refuses the cap", async () => {
    const f = fixture();
    f.state.refuse = true;
    f.cap.start();
    expect(f.cap.room()).toBeUndefined();
    f.state.refuse = false;
    await f.seconds(1);
    expect(f.held).toEqual([50]);
  });

  it("leaves no cap behind when it stops", () => {
    const f = fixture();
    f.cap.start();
    f.cap.dispose();
    expect(f.held).toEqual([50, null]);
  });

  it("leaves the load line the cap less what crew programs already use", async () => {
    const f = fixture();
    f.cap.start();
    expect(f.cap.room()).toBe(12);
    f.state.busy = 4;
    await f.seconds(5);
    expect(f.cap.room()).toBeCloseTo(8);
    // Programs outside the cap's reach cannot leave less than nothing.
    f.state.busy = 20;
    await f.seconds(5);
    expect(f.cap.room()).toBe(0);
    f.turn(away);
    expect(f.cap.room()).toBeUndefined();
  });
});

describe("a work computer's saved setting", () => {
  it("starts on at half, and keeps what the home sent across a restart", () => {
    const file = join(scratchDir("crew-cap-"), "load", "crew-cap.json");
    const first = new CrewCapFile(file);
    expect(first.get()).toEqual({ on: true, share: 50 });
    expect(first.set({ on: true, share: 50 })).toBe(false);
    expect(first.set({ on: false, share: 75 })).toBe(true);
    expect(new CrewCapFile(file).get()).toEqual({ on: false, share: 75 });
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ on: false, share: 75 });
    writeFileSync(file, '{"on":true,"share":400}');
    expect(new CrewCapFile(file).get()).toEqual({ on: true, share: 50 });
  });
});

/**
 * The captain's choice on the review of this change: another user's helper on
 * the same PC follows the home's reading, and says what it does once that
 * reading stops arriving.
 */
describe("a share the home sends another user on the same PC", () => {
  it("holds the tighter share and lapses 10 seconds after it was last sent", () => {
    let now = 0;
    const followed = new FollowedShare(() => now);
    // This user's own session reads away: the home's share alone holds.
    followed.set(25);
    expect(followed.hold(null)).toBe(25);
    // Someone is at this session too: the tighter of the two.
    expect(followed.hold(12.5)).toBe(12.5);
    expect(followed.hold(50)).toBe(25);
    now = 9_999;
    expect(followed.hold(null)).toBe(25);
    now = 10_000;
    expect(followed.hold(null)).toBeNull();
    expect(followed.hold(50)).toBe(50);
    // The home reads the person as gone: the share ends at once.
    followed.set(25);
    followed.set(null);
    expect(followed.hold(null)).toBeNull();
  });
});
