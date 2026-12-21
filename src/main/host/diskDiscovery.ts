import { hostEnv } from "@core/hostEnv";
import type {
  DiskDiscovery,
  DiskHelperAnswer,
  DiskHelperAsk,
  PathReading,
} from "@core/placed/diskVolumes";
import { type UtilityProcess, utilityProcess } from "electron";
import { stopsWithoutWaiting } from "./stopWithoutWaiting";

const DISCOVERY_TIME_LIMIT_MS = 2_000;

type Helper = {
  process: UtilityProcess;
  spawned: boolean;
  stalled: boolean;
  asks: Map<number, { path: string; settle: (reading: PathReading) => void }>;
};

/** One helper answers every ask and stays running; a missed answer ends it. */
export function diskDiscovery(entry: string): DiskDiscovery {
  let helper: Helper | undefined;
  let lastId = 0;

  const start = (): Helper => {
    const started: Helper = {
      process: stopsWithoutWaiting(
        utilityProcess.fork(entry, [], {
          // i18n-exempt: System process name, not app interface text.
          serviceName: "Infinitary Disk Discovery",
          stdio: "ignore",
          env: hostEnv(),
        }),
      ),
      spawned: false,
      stalled: false,
      asks: new Map(),
    };
    started.process.on("message", ({ id, reading }: DiskHelperAnswer) => {
      started.asks.get(id)?.settle(reading);
    });
    started.process.once("spawn", () => {
      started.spawned = true;
      for (const [id, { path }] of started.asks)
        started.process.postMessage({ id, path } satisfies DiskHelperAsk);
    });
    started.process.once("exit", () => {
      if (helper === started) helper = undefined;
      for (const { settle } of started.asks.values()) settle(undefined);
    });
    return started;
  };

  return (path) =>
    new Promise((resolve) => {
      helper ??= start();
      const current = helper;
      // A stalled helper's replacement waits until it has actually exited.
      if (current.stalled) return resolve(undefined);
      const id = ++lastId;
      const timer = setTimeout(() => {
        current.stalled = true;
        current.process.kill();
      }, DISCOVERY_TIME_LIMIT_MS);
      timer.unref();
      current.asks.set(id, {
        path,
        settle: (reading) => {
          clearTimeout(timer);
          current.asks.delete(id);
          resolve(reading);
        },
      });
      if (current.spawned) current.process.postMessage({ id, path } satisfies DiskHelperAsk);
    });
}
