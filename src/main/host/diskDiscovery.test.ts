import { EventEmitter } from "node:events";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { diskDiscovery } from "./diskDiscovery";

const fixture = vi.hoisted(() => ({ fork: vi.fn() }));
vi.mock("electron", () => ({ utilityProcess: { fork: fixture.fork } }));

class Helper extends EventEmitter {
  readonly postMessage = vi.fn();
  readonly kill = vi.fn();
}

const helpers: Helper[] = [];
// stopsWithoutWaiting replaces each helper's kill, so the Electron kill it wraps is kept here.
const killed: Helper["kill"][] = [];
beforeEach(() => {
  vi.useFakeTimers();
  fixture.fork.mockImplementation(() => {
    const helper = new Helper();
    helpers.push(helper);
    killed.push(helper.kill);
    return helper;
  });
});
afterEach(() => {
  vi.useRealTimers();
  fixture.fork.mockReset();
  helpers.length = 0;
  killed.length = 0;
});

it("keeps one helper running and starts another only after a missed 2-second answer has ended it", async () => {
  // The ask to cut lag: one program reads the disks, restarted only when it misses its answer.
  const discover = diskDiscovery("diskVolumeProcess.js");
  const first = discover("C:\\Users\\sam\\work");
  const second = discover("C:\\Users\\sam\\work\\evidence");
  helpers[0]?.emit("spawn");
  expect(helpers[0]?.postMessage.mock.calls).toEqual([
    [{ id: 1, path: "C:\\Users\\sam\\work" }],
    [{ id: 2, path: "C:\\Users\\sam\\work\\evidence" }],
  ]);
  helpers[0]?.emit("message", { id: 2, reading: null });
  helpers[0]?.emit("message", { id: 1, reading: undefined });
  expect(await Promise.all([first, second])).toEqual([undefined, null]);

  vi.advanceTimersByTime(60_000);
  const stalled = discover("C:\\Users\\sam\\work");
  vi.advanceTimersByTime(1_999);
  expect(killed[0]).not.toHaveBeenCalled();
  expect(fixture.fork).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  expect(killed[0]).toHaveBeenCalledTimes(1);
  expect(await discover("C:\\Users\\sam\\work")).toBeUndefined();
  expect(fixture.fork).toHaveBeenCalledTimes(1);
  helpers[0]?.emit("exit");
  expect(await stalled).toBeUndefined();
  void discover("C:\\Users\\sam\\work");
  expect(fixture.fork).toHaveBeenCalledTimes(2);
});

// A stuck read on one disk must not hold another disk's answer already in, or the app's
// round: the stuck folder answers undefined at the time limit, the answered one keeps its reading.
it("settles a stuck disk read alone and keeps another disk's answer", async () => {
  const discover = diskDiscovery("diskVolumeProcess.js");
  const stuck = discover("C:\\Users\\sam\\stuck");
  const answered = discover("D:\\Work");
  helpers[0]?.emit("spawn");
  const reading = {
    throughParent: false,
    device: 1n,
    mountIdentity: "d",
    volumeIdentity: "d",
    freeBytes: 5,
    totalBytes: 9,
  };
  helpers[0]?.emit("message", { id: 2, reading });
  expect(await answered).toBe(reading);
  expect(killed[0]).not.toHaveBeenCalled();

  vi.advanceTimersByTime(2_000);
  expect(killed[0]).toHaveBeenCalledTimes(1);
  helpers[0]?.emit("exit");
  expect(await stuck).toBeUndefined();
});
