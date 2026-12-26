import { clearTimeout, setTimeout } from "node:timers";
import { Worker } from "node:worker_threads";
import type { DiskLocation, DiskResources } from "@shared/diskResources";
import { hostEnv } from "../hostEnv";
import { READ_VOLUME } from "./diskVolumeProbe";

export type VolumeSpace = {
  diskName?: DiskResources["volumes"][number]["panelDisk"];
  device: bigint;
  mountIdentity: string;
  volumeIdentity: string;
  freeBytes: number;
  totalBytes: number;
  location: DiskLocation;
};
export type VolumeRead = {
  volumes: VolumeSpace[];
  incomplete: boolean;
  /**
   * Where each listed folder that answered this round sits, by its volume's mount, so a
   * reader can find the volume holding one task's working copy (`lineDiskOf`); a volume
   * keeps only its first folder's location.
   */
  placed?: { location: DiskLocation; mountIdentity: string }[];
};
export type DiskPath = { path: string; location: DiskLocation };
// Longer than a discovery helper's own answer limit, so a stalled helper settles inside its round.
const DISK_READ_BUDGET_MS = 3_000;

/** `throughParent` marks a missing folder, read through the nearest folder above it that exists. */
export type PathReading =
  | (Omit<VolumeSpace, "location"> & { throughParent: boolean })
  | null
  | undefined;
export type DiskDiscovery = (path: string) => Promise<PathReading>;
export type DiskHelperAsk = { id: number; path: string };
export type DiskHelperAnswer = { id: number; reading: PathReading };

const VOLUME_WORKER_LIMIT = 8;
const VOLUME_STRANDED_LIMIT = 32;

export function readPath(path: string): Promise<PathReading> {
  return new Promise((resolve) => {
    const worker = new Worker(READ_VOLUME, { eval: true, workerData: path, env: hostEnv() });
    worker.once("message", resolve);
    worker.once("error", () => resolve(undefined));
    worker.once("exit", () => resolve(undefined));
    // The caller's budget timer holds the process while it waits; the thread holds none, so a
    // read on a slow mount ends with the process once its call under way returns, which Node's
    // exit waits for. After the listener: adding a worker's first "message" listener refs it
    // again in Node.
    worker.unref();
  });
}

type Mapped = { mount: string; present: boolean };

/**
 * Maps each folder to its disk once, then reads one folder per disk. A disk's
 * folders are mapped again when that folder no longer answers for the same disk.
 */
export class DiskVolumeReader {
  private readonly mapped = new Map<string, Mapped>();
  private readonly pending = new Set<string>();

  constructor(private readonly discover: DiskDiscovery = readPath) {}

  /** The disk holding this very path now; a path that has gone is not answered by its parent. */
  async readFresh(entry: DiskPath): Promise<VolumeSpace | undefined> {
    const { volumes } = await this.read([entry]);
    return this.mapped.get(entry.path)?.present ? volumes[0] : undefined;
  }

  async read(paths: readonly DiskPath[]): Promise<VolumeRead> {
    const unique = new Map<string, DiskPath>();
    for (const entry of paths) if (!unique.has(entry.path)) unique.set(entry.path, entry);
    for (const path of this.mapped.keys()) if (!unique.has(path)) this.mapped.delete(path);
    const ordered = [...unique.keys()];
    const results = new Map<string, PathReading>();
    const asked = new Set<string>();
    const until = performance.now() + DISK_READ_BUDGET_MS;
    // A disk that changed unmaps its folders, which are then asked in the same round.
    for (;;) {
      const due = [
        ...new Set([
          ...this.representatives(ordered).values(),
          ...ordered.filter((path) => !this.mapped.has(path)),
        ]),
      ].filter((path) => !asked.has(path));
      if (!due.length || performance.now() >= until) break;
      for (const path of due) asked.add(path);
      await this.ask(due, until, (path, result) => {
        results.set(path, result);
        this.map(path, result);
      });
    }
    const representatives = this.representatives(ordered);
    const volumes: VolumeSpace[] = [];
    const placed: { location: DiskLocation; mountIdentity: string }[] = [];
    for (const [path, { location }] of unique) {
      const result = results.get(path);
      const mapping = this.mapped.get(path);
      if (mapping?.present) placed.push({ location, mountIdentity: mapping.mount });
      if (!result || representatives.get(result.mountIdentity) !== path) continue;
      const { throughParent: _, ...space } = result;
      volumes.push({ ...space, location });
    }
    const unanswered =
      ordered.some((path) => !this.mapped.has(path) && results.get(path) !== null) ||
      [...representatives.values()].some((path) => !results.get(path));
    return { incomplete: unanswered || !volumes.length, volumes, placed };
  }

  /** Each mapped disk's folder to read: the first that exists, else the first read through a parent. */
  private representatives(ordered: readonly string[]): Map<string, string> {
    const chosen = new Map<string, { path: string; present: boolean }>();
    for (const path of ordered) {
      const entry = this.mapped.get(path);
      if (!entry) continue;
      const held = chosen.get(entry.mount);
      if (!held || (entry.present && !held.present))
        chosen.set(entry.mount, { path, present: entry.present });
    }
    return new Map([...chosen].map(([mount, { path }]) => [mount, path]));
  }

  private map(path: string, result: PathReading): void {
    // No answer says nothing about which disk holds the folder.
    if (result === undefined) return;
    const before = this.mapped.get(path)?.mount;
    if (before !== undefined && before !== result?.mountIdentity)
      for (const [other, { mount }] of this.mapped) if (mount === before) this.mapped.delete(other);
    if (result)
      this.mapped.set(path, { mount: result.mountIdentity, present: !result.throughParent });
  }

  private ask(
    paths: readonly string[],
    until: number,
    answer: (path: string, result: PathReading) => void,
  ): Promise<void> {
    return new Promise((resolve) => {
      const waiting = [...paths];
      let outstanding = 0;
      let over = false;
      const finish = () => {
        over = true;
        clearTimeout(timer);
        resolve();
      };
      const advance = () => {
        while (outstanding < VOLUME_WORKER_LIMIT) {
          const path = waiting.shift();
          if (path === undefined) break;
          if (this.pending.has(path)) continue;
          // A mapped disk's folder keeps its own slot; unidentified mounts cannot occupy it.
          if (
            !this.mapped.has(path) &&
            [...this.pending].filter((other) => !this.mapped.has(other)).length >=
              VOLUME_STRANDED_LIMIT
          )
            continue;
          this.pending.add(path);
          outstanding++;
          void this.discover(path)
            .catch(() => undefined)
            .then((result) => {
              this.pending.delete(path);
              if (over) return;
              outstanding--;
              answer(path, result);
              advance();
            });
        }
        if (!outstanding) finish();
      };
      const timer = setTimeout(finish, Math.max(0, until - performance.now()));
      advance();
    });
  }
}
