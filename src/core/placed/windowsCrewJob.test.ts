import { describe, expect, it, vi } from "vitest";
import { WindowsCrewJob } from "./windowsCrewJob";

/**
 * The approved lag plan set out to cut the programs the app starts over and
 * over. Making the crew job starts one, and the cap asks for the job every
 * second while the person types, as does every new crew program. Fixture: the
 * two ways starting that program fails, an answer of no and a thrown spawn
 * error. Failure: a job made again on each ask starts a program each time.
 */
describe("a crew job Windows refuses to make", () => {
  it.each([
    ["its first program is refused", () => undefined],
    [
      "starting its first program throws",
      () => {
        throw new Error("spawn EPERM");
      },
    ],
  ])("is tried once where %s", (_, refuse: () => undefined) => {
    const make = vi.fn(refuse);
    const crew = new WindowsCrewJob(make);
    expect(crew.cap(50)).toBe(false);
    expect(crew.cap(50)).toBe(false);
    expect(crew.join({})).toBe(false);
    expect(crew.usedMs()).toBe(0);
    expect(make).toHaveBeenCalledOnce();
  });
});
