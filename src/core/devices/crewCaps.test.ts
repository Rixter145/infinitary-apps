import { afterEach, describe, expect, it, vi } from "vitest";
import { openInMemoryDatabase } from "../storage/db";
import { SettingsStore } from "../storage/settingsStore";
import { CrewCaps } from "./crewCaps";

/**
 * The approved lag plan's setting: a switch and share for each Windows
 * computer, on by default, saved per computer. A Mac or Linux computer has
 * none and behaves as before.
 */

const devices = [
  { id: "desk-pc", system: "windows" as const },
  { id: "mini", system: "macos" as const },
  { id: "tower", system: "linux" as const },
];

/** The same PC with another user's helper on it, beside a PC elsewhere. */
const shared = [
  { id: "other-user", system: "windows" as const, onThisMac: true },
  { id: "desk-pc", system: "windows" as const },
];

const made: CrewCaps[] = [];
afterEach(() => {
  for (const caps of made.splice(0)) caps.dispose();
});

function fixture(
  windowsHere: boolean,
  database = openInMemoryDatabase(),
  list: readonly { id: string; system: "windows" | "macos" | "linux" }[] = devices,
) {
  const send = vi.fn();
  const input = { seconds: 1 };
  const reading: { now?: () => void } = {};
  const changed = vi.fn();
  const held: (number | null)[] = [];
  const caps = new CrewCaps({
    settings: new SettingsStore(database),
    windowsHere,
    presence: {
      presence: () => ({ away: false, watched: true }),
      idle: () => input,
      listen: (read) => {
        reading.now = () => read({ away: false, watched: true });
        return () => {};
      },
    },
    devices: () => list,
    inReach: () => true,
    runs: () => 1,
    processors: 24,
    capped: () => {},
    send,
    changed,
    job: {
      cap: (share) => {
        held.push(share);
        return true;
      },
      usedMs: () => 0,
    },
  });
  made.push(caps);
  return { caps, database, send, changed, held, input, read: () => reading.now?.() };
}

describe("the home's processor limits", () => {
  it("names one row for each Windows computer, on at half", () => {
    expect(fixture(true).caps.rows()).toEqual([
      { deviceId: null, on: true, share: 50 },
      { deviceId: "desk-pc", on: true, share: 50 },
    ]);
  });

  it("names no row, caps nothing and orders nothing for a Mac or Linux computer", () => {
    const f = fixture(false);
    expect(f.caps.rows()).toEqual([{ deviceId: "desk-pc", on: true, share: 50 }]);
    expect(f.held).toEqual([]);
    expect(f.caps.room()).toBeUndefined();
    expect(f.caps.orderFor("mini")).toBeUndefined();
    expect(f.caps.orderFor("tower")).toBeUndefined();
    expect(() => f.caps.set({ deviceId: "mini", on: true, share: 25 })).toThrow(
      "Only a Windows computer has a processor limit for crew work.",
    );
    expect(() => f.caps.set({ deviceId: null, on: true, share: 25 })).toThrow(
      "Only a Windows computer",
    );
  });

  it("saves each computer's own setting, applying this PC's at once", () => {
    const f = fixture(true);
    f.caps.set({ deviceId: null, on: true, share: 25 });
    expect(f.held).toEqual([50, 25]);
    expect(f.send).not.toHaveBeenCalled();
    f.caps.set({ deviceId: "desk-pc", on: false, share: 75 });
    expect(f.send).toHaveBeenCalledExactlyOnceWith("desk-pc");
    expect(f.caps.orderFor("desk-pc")).toEqual({ on: false, share: 75 });
    expect(f.held).toEqual([50, 25]);
    const saved = [
      { deviceId: null, on: true, share: 25 },
      { deviceId: "desk-pc", on: false, share: 75 },
    ];
    expect(f.changed).toHaveBeenLastCalledWith(saved);
    // A restart reads the same database.
    expect(fixture(true, f.database).caps.rows()).toEqual(saved);
  });
});

/**
 * The captain's choice on the review of this change: another user's limit on
 * the same PC follows this PC's input, and both users' crews together stay
 * within the share.
 */
describe("another user's crew on the same PC", () => {
  it("holds its part of this PC's share while the person uses it, and none once they are gone", () => {
    const f = fixture(true, openInMemoryDatabase(), shared);
    // 24 processors at half, with work here only: the idle crew keeps an eighth of the 50.
    expect(f.caps.followFor("other-user")).toEqual({ share: 6.25 });
    expect(f.caps.followFor("desk-pc")).toBeUndefined();
    expect(f.send).toHaveBeenLastCalledWith("other-user");
    expect(f.held).toEqual([43.75]);
    // Its programs start using 2 processors: the two working crews halve the share.
    f.caps.followed("other-user", 6.25, { runs: [], crewUsed: 2 });
    f.read();
    expect(f.caps.followFor("other-user")).toEqual({ share: 25 });
    expect(f.held.at(-1)).toBe(25);
    // They end: this PC takes the part back only once the other crew has given it up.
    f.caps.followed("other-user", 25, { runs: [], crewUsed: 0 });
    f.read();
    expect(f.caps.followFor("other-user")).toEqual({ share: 6.25 });
    expect(f.held.at(-1)).toBe(25);
    f.caps.followed("other-user", 6.25, { runs: [], crewUsed: 0 });
    f.read();
    expect(f.held.at(-1)).toBe(43.75);
    // 2 minutes without input.
    f.input.seconds = 120;
    f.send.mockClear();
    f.read();
    expect(f.caps.followFor("other-user")).toEqual({ share: null });
    expect(f.send).toHaveBeenCalledExactlyOnceWith("other-user");
    expect(f.held.at(-1)).toBeNull();
  });

  it("keeps no part for a helper that answers it cannot hold one", () => {
    const f = fixture(true, openInMemoryDatabase(), shared);
    f.caps.followed("other-user", 6.25, { runs: [] });
    f.read();
    expect(f.held.at(-1)).toBe(50);
    expect(f.caps.followFor("other-user")).toEqual({ share: null });
  });

  it("holds it to its own row's share while this PC's limit is off", () => {
    const f = fixture(true, openInMemoryDatabase(), shared);
    f.caps.set({ deviceId: "other-user", on: true, share: 25 });
    f.caps.set({ deviceId: null, on: false, share: 50 });
    expect(f.caps.followFor("other-user")).toEqual({ share: 25 });
    expect(f.held.at(-1)).toBeNull();
  });
});
