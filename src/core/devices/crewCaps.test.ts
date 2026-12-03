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

const made: CrewCaps[] = [];
afterEach(() => {
  for (const caps of made.splice(0)) caps.dispose();
});

function fixture(windowsHere: boolean, database = openInMemoryDatabase()) {
  const send = vi.fn();
  const changed = vi.fn();
  const held: (number | null)[] = [];
  const caps = new CrewCaps({
    settings: new SettingsStore(database),
    windowsHere,
    presence: {
      presence: () => ({ away: false, watched: true }),
      idle: () => ({ seconds: 1 }),
      listen: () => () => {},
    },
    devices: () => devices,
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
  return { caps, database, send, changed, held };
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
