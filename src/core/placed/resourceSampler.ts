import { randomUUID } from "node:crypto";
import { type CpuInfo, cpus } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import type { DiskObservation, DiskReceipt, DiskResources } from "@shared/diskResources";
import {
  type FseventsdReading,
  RESOURCE_MAX_SAMPLE_MS,
  RESOURCE_SAMPLE_MS,
  type ResourceMemory,
  type ResourceObservation,
  validResourceMemory,
} from "@shared/resources";
import { hostPlatform } from "../platform";
import { DiskBrake } from "./diskBrake";
import type { DiskProcessSource } from "./diskDiagnosis";
import type { DiskTaskFolders } from "./diskFolders";
import { DiskVolumeReader, type VolumeRead } from "./diskVolumes";
import { DiskWatch, type DiskWatchOptions, diskPaths } from "./diskWatch";
import { ProcessAttribution, type ProcessReading, processResources } from "./processResources";
import { processRoots } from "./processRoots";
import { folderOwners, readWorkingFolders } from "./workingFolders";

/** Disks are read on this clock of their own; every reading served in between answers from the last. */
export const DISK_INTERVAL_MS = 10_000;

export type CpuWindow = { epoch: string; start: number; end: number };

/** `firstAt` is the wall-clock time just before the first reading, which process births compare against. */
export type ProcessWindow = { first: ProcessReading[]; firstAt: number; elapsedMs: number };

export type ResourceSamplerOptions = {
  /** The host supplies memory facts; core never reaches into Electron. A Mac read is async. */
  memory?: () => ResourceMemory | null | Promise<ResourceMemory | null>;
  cpus?: () => CpuInfo[];
  processes?: () => Promise<ProcessReading[] | null>;
  fseventsd?: () => Promise<FseventsdReading | undefined>;
  /** Monotonic, so a clock correction cannot make an old reading new. */
  now?: () => number;
  /** Wall clock, read beside each process reading so births inside the window count. */
  wallNow?: () => number;
  wait?: (ms: number) => Promise<unknown>;
  disk?: DiskWatchOptions;
  /** Local owners reuse this completed window; process metadata never crosses the connection. */
  observed?: (
    observation: ResourceObservation,
    processes: ProcessReading[] | null,
    started: number,
    window?: ProcessWindow,
    cpuWindow?: CpuWindow,
  ) => void;
};

/** Shared resource windows and disk history for the home and work mode. */
export class ResourceSampler {
  private readonly epoch = randomUUID();
  private sequence = 0;
  private readonly attribution = new ProcessAttribution();
  private readonly disk: DiskWatch | undefined;
  private readonly brake?: DiskBrake;
  private pending: Promise<ResourceObservation> | undefined;
  private lastProcesses: ProcessReading[] | null = null;
  private processWindow: ProcessWindow | undefined;
  private cpuWindow: CpuWindow | undefined;
  private baseline:
    | {
        cpus: CpuInfo[];
        at: number;
        processes: ProcessReading[] | null;
        processAt: number;
        processWallAt: number;
      }
    | undefined;

  constructor(private readonly options: ResourceSamplerOptions = {}) {
    const disk = options.disk;
    this.disk = disk ? new DiskWatch(disk) : undefined;
    // Mac only. A pause needs every open writer of the file, and on Linux a program
    // that refuses to list its open files leaves that inventory incomplete.
    if (disk?.pauses && hostPlatform() === "darwin") {
      this.brake = new DiskBrake({ pauses: disk.pauses, tasks: () => this.diskTasks() });
      const reader = new DiskVolumeReader(disk.discovery);
      const attribution = new ProcessAttribution();
      this.brake.start(
        () => reader.read(diskPaths(disk.roots, this.diskTasks())),
        async () => {
          const tasks = this.diskTasks();
          const processes = (await options.processes?.()) ?? [];
          return {
            processes,
            owners: attribution.owners(
              processes,
              processRoots.read(),
              processRoots.readGroups(),
              await this.folderOwners(processes, tasks),
            ),
          };
        },
      );
    }
  }

  /**
   * Simultaneous readers share one bounded window, not independent CPU baselines.
   * `fseventsd: false` neither reads the file change service nor reports its last reading.
   */
  read(receipt?: DiskReceipt, only?: { fseventsd: false }): Promise<ResourceObservation> {
    if (receipt?.epoch === this.epoch) this.disk?.acknowledge(receipt);
    this.daemonWatched = only?.fseventsd !== false;
    if (!this.daemonWatched) this.daemon = undefined;
    if (this.pending) return this.pending;
    const started = this.now();
    const pending = this.sample()
      .then((observation) => {
        this.options.observed?.(
          observation,
          this.lastProcesses,
          started,
          this.processWindow,
          this.cpuWindow,
        );
        return observation;
      })
      .finally(() => {
        if (this.pending === pending) this.pending = undefined;
      });
    this.pending = pending;
    return pending;
  }

  async readDisk(receipt?: DiskReceipt): Promise<DiskObservation | null> {
    if (receipt?.epoch === this.epoch) this.disk?.acknowledge(receipt);
    if (!this.disk || this.pending) return null;
    this.startDiskClock();
    if (!this.diskObserved && !this.diskReading) await this.diskRound;
    // If a full resource window started meanwhile, it owns this reading.
    if (this.pending) return null;
    const sequence = ++this.sequence;
    const tasks = this.diskTasks();
    const disk = this.diskFacts(sequence, async () => {
      const platform = hostPlatform();
      const processes =
        platform === "darwin" || platform === "linux" || tasks.length
          ? ((await this.options.processes?.()) ?? [])
          : [];
      const owners = processes.length
        ? this.attribution.owners(
            processes,
            processRoots.read(),
            processRoots.readGroups(),
            await this.folderOwners(processes, tasks),
          )
        : new Map<number, string>();
      return { processes, owners };
    });
    return disk ? { epoch: this.epoch, sequence, disk } : null;
  }

  dispose(): void {
    this.disposed = true;
    clearInterval(this.diskClock);
    this.brake?.dispose();
  }

  /** No open task here, or an unreadable listing, attributes nothing by folder. */
  private async folderOwners(
    rows: ProcessReading[],
    diskTasks: readonly DiskTaskFolders[],
  ): Promise<Map<number, string>> {
    const tasks = diskTasks.map(({ taskId, work, temp }) => ({
      taskId,
      folders: work ? [work, temp] : [temp],
    }));
    if (tasks.length === 0) return new Map();
    const folders = await readWorkingFolders(rows.map((row) => row.pid)).catch(() => null);
    return folders ? folderOwners(folders, tasks) : new Map();
  }

  private diskTasks(): readonly DiskTaskFolders[] {
    try {
      return this.options.disk?.tasks() ?? [];
    } catch {
      // A folder inventory unavailable to the watch must not refuse a resource reading.
      return [];
    }
  }

  /** A reading the history has not taken in yet. */
  private diskReading: { space: VolumeRead; tasks: readonly DiskTaskFolders[]; at: number } | null =
    null;
  private diskObserved = false;
  private diskRound: Promise<void> | undefined;
  private diskClock: ReturnType<typeof setInterval> | undefined;
  private disposed = false;

  private startDiskClock(): void {
    if (!this.disk || this.diskClock || this.disposed) return;
    this.refreshDisk(this.disk);
    this.diskClock = setInterval(() => this.disk && this.refreshDisk(this.disk), DISK_INTERVAL_MS);
    this.diskClock.unref();
  }

  private refreshDisk(disk: DiskWatch): void {
    if (this.diskRound) return;
    const tasks = this.diskTasks();
    this.diskRound = disk
      .space(tasks)
      .then((space) => {
        this.diskReading = { space, tasks, at: this.now() };
      })
      .catch(() => {
        // A failed round leaves the disk unknown until the next one.
        this.diskReading = null;
        this.diskObserved = false;
      })
      .finally(() => {
        this.diskRound = undefined;
      });
  }

  private daemon?: { reading: FseventsdReading; at: number };
  private daemonInFlight = false;
  private daemonWatched = true;

  private readDaemon(): void {
    if (!this.options.fseventsd || !this.daemonWatched || this.daemonInFlight) return;
    this.daemonInFlight = true;
    void this.options
      .fseventsd()
      .then(
        (reading) => {
          this.daemon =
            reading && this.daemonWatched ? { reading, at: performance.now() } : undefined;
        },
        () => {
          this.daemon = undefined;
        },
      )
      .finally(() => {
        this.daemonInFlight = false;
      });
  }

  /** Each disk reading enters the history once, at the time it was taken. */
  private diskFacts(sequence: number, processes: DiskProcessSource): DiskResources | undefined {
    const reading = this.diskReading;
    if (!reading) return this.diskObserved ? this.disk?.report(this.now(), sequence) : undefined;
    this.diskReading = null;
    this.diskObserved = true;
    return this.disk?.observe(reading.space, reading.tasks, reading.at, sequence, processes);
  }

  private now(): number {
    return (this.options.now ?? (() => performance.now()))();
  }

  private async sample(): Promise<ResourceObservation> {
    this.lastProcesses = null;
    this.processWindow = undefined;
    this.cpuWindow = undefined;
    const stamp = { epoch: this.epoch, sequence: ++this.sequence };
    const unknown = (reason: "unavailable" | "interrupted"): ResourceObservation => ({
      ...stamp,
      status: "unknown",
      reason,
    });
    if (!this.options.memory) return unknown("unavailable");
    try {
      const diskTasks = this.diskTasks();
      this.startDiskClock();
      this.readDaemon();
      const readCpus = this.options.cpus ?? cpus;
      const now = () => this.now();
      const readProcess = this.options.processes;
      const wallNow = this.options.wallNow ?? Date.now;
      const previous = this.baseline;
      this.baseline = undefined;
      const elapsed = previous ? now() - previous.at : -1;
      const reuse = previous && elapsed >= 0 && elapsed <= RESOURCE_MAX_SAMPLE_MS;
      const firstAt = reuse ? previous.processWallAt : wallNow();
      const firstProcesses = reuse ? previous.processes : readProcess ? await readProcess() : null;
      const processStart = reuse ? previous.processAt : now();
      if (firstProcesses)
        this.attribution.owners(firstProcesses, processRoots.read(), processRoots.readGroups());
      const first = reuse ? previous.cpus : readCpus();
      const start = reuse ? previous.at : now();
      const pause = this.options.wait ?? wait;
      // Timers can wake just before their requested millisecond, more than once.
      // Wait until the window is finished rather than presenting an early wake
      // as missing CPU information. A reused window may be finished already.
      const remaining = () => RESOURCE_SAMPLE_MS - (now() - start);
      while (remaining() > 0) await pause(Math.ceil(remaining()));
      const last = readCpus();
      const at = now();
      const sampleMs = at - start;
      if (sampleMs < RESOURCE_SAMPLE_MS || sampleMs > RESOURCE_MAX_SAMPLE_MS)
        return unknown("interrupted");
      if (first.length === 0 || first.length !== last.length || last.length > 65_536)
        return unknown("interrupted");
      const processWallAt = wallNow();
      const lastProcesses = readProcess ? await readProcess() : null;
      this.lastProcesses = lastProcesses;
      const processAt = now();
      const processMs = processAt - processStart;
      this.baseline = { cpus: last, at, processes: lastProcesses, processAt, processWallAt };
      if (firstProcesses)
        this.processWindow = { first: firstProcesses, firstAt, elapsedMs: processMs };
      const diskAndProcessOwners = lastProcesses
        ? this.attribution.owners(
            lastProcesses,
            processRoots.read(),
            processRoots.readGroups(),
            await this.folderOwners(lastProcesses, diskTasks),
          )
        : new Map<number, string>();
      const processes =
        firstProcesses && lastProcesses
          ? processResources(
              firstProcesses,
              lastProcesses,
              diskAndProcessOwners,
              processMs,
              firstAt,
            )
          : { status: "unknown" as const };
      const memory = await this.options.memory();
      if (!memory || !validResourceMemory(memory)) return unknown("unavailable");
      const disk = this.diskFacts(stamp.sequence, {
        processes: lastProcesses ?? [],
        owners: diskAndProcessOwners,
      });
      let total = 0;
      let idle = 0;
      for (let index = 0; index < last.length; index++) {
        const before = first[index]?.times;
        const after = last[index]?.times;
        if (!before || !after) return unknown("interrupted");
        let cpuTotal = 0;
        for (const field of ["user", "nice", "sys", "idle", "irq"] as const) {
          const delta = after[field] - before[field];
          if (!Number.isFinite(delta) || delta < 0) return unknown("interrupted");
          cpuTotal += delta;
        }
        if (cpuTotal <= 0) return unknown("interrupted");
        total += cpuTotal;
        idle += after.idle - before.idle;
      }
      const fseventsd =
        this.daemonWatched && this.daemon && performance.now() - this.daemon.at < 90_000
          ? this.daemon.reading
          : undefined;
      this.cpuWindow = { epoch: this.epoch, start, end: at };
      return {
        ...stamp,
        status: "sampled",
        sampleMs,
        cpu: { logicalCpus: last.length, idleFraction: idle / total },
        memory,
        ...(disk ? { disk } : {}),
        ...(readProcess ? { processes } : {}),
        ...(fseventsd ? { fseventsd } : {}),
      };
    } catch {
      return unknown("unavailable");
    }
  }
}
