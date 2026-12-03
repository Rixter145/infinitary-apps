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
beforeEach(() => {
  vi.useFakeTimers();
  fixture.fork.mockImplementation(() => {
    const helper = new Helper();
    helpers.push(helper);
    return helper;
  });
});
afterEach(() => {
  vi.useRealTimers();
  fixture.fork.mockReset();
  helpers.length = 0;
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
  expect(helpers[0]?.kill).not.toHaveBeenCalled();
  expect(fixture.fork).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  expect(helpers[0]?.kill).toHaveBeenCalledTimes(1);
  expect(await discover("C:\\Users\\sam\\work")).toBeUndefined();
  expect(fixture.fork).toHaveBeenCalledTimes(1);
  helpers[0]?.emit("exit");
  expect(await stalled).toBeUndefined();
  void discover("C:\\Users\\sam\\work");
  expect(fixture.fork).toHaveBeenCalledTimes(2);
});
