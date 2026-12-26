import { lstat, readdir } from "node:fs/promises";
import { basename, join, relative, sep } from "node:path";
import type { OutputStop } from "@shared/load";
import { OUTPUT_LIMIT_BYTES } from "../jobs/outputLimit";
import { hostPlatform } from "../platform";
import { eligibility } from "./diskBrake";
import { readDiskOpenFiles } from "./diskOpenFiles";
import { endHolder, type FolderHolder } from "./folderHolders";
import { type ProcessReading, readProcesses } from "./processResources";
import type { ShellGroups } from "./shellGroups";
import {
  programName,
  readWindowsFileUsers,
  readWindowsPlaces,
  windowsJobs,
} from "./windowsProcesses";

/**
 * Stops a Claude crewmate's background command once its saved output reaches
 * the limit, and keeps what it stopped for the computer's load reading, which
 * carries it to the home (`OutputStopNotices`). The client's commands write
 * straight to `claude…/<folder>/<session>/tasks/<command>.output` in the
 * task's temporary folder, never through the app. The client watches the
 * size of a command it still runs, but not of a program a finished command
 * left running with `&`, which writes on until the disk is full.
 *
 * It ends only programs of the task the file belongs to that hold the file
 * open, never the app, the Claude client or a program above them. On a Mac
 * or Linux those are the file's writers. Windows names every program with
 * the file open but not whether it writes, so there a holder must also be in
 * a job the app made for one of the task's commands, which leaves out a
 * virus scanner or a backup; a command of the same task that only reads the
 * runaway file, such as `tail -f`, ends with it.
 */

export const OUTPUT_WATCH_INTERVAL_MS = 5_000;
/** How long a stop stays in the readings, so a home that missed a few still reads it. */
const STOP_KEEP_MS = 10 * 60_000;
/** A program can start another writer between the reading and its end; what is left waits for the next look. */
const PASSES = 3;
/** The most stops one reading carries, newest kept, and programs one stop names (`outputStopSchema`). */
const OUTPUT_STOPS_MAX = 50;
const PROGRAMS_NAMED_MAX = 5;
/** Names this run of the app, so two runs' stops never share an id. */
const RUN = Date.now().toString(36);

export type OutputTask = { taskId: string; temp: string };

const foldersIn = async (path: string, wanted: (name: string) => boolean = () => true) =>
  (await readdir(path, { withFileTypes: true }).catch(() => []))
    .filter((entry) => entry.isDirectory() && wanted(entry.name))
    .map((entry) => join(path, entry.name));

/** Each command output the Claude clients of a task saved in its temporary folder, with its size. */
async function savedOutputs(temp: string): Promise<{ path: string; bytes: number }[]> {
  const outputs: { path: string; bytes: number }[] = [];
  for (const client of await foldersIn(temp, (name) => /^claude(-|$)/.test(name)))
    for (const folder of await foldersIn(client))
      for (const session of await foldersIn(folder)) {
        const tasks = join(session, "tasks");
        for (const entry of await readdir(tasks, { withFileTypes: true }).catch(() => [])) {
          // The client links a subagent's output to its transcript, which is no command's.
          if (!entry.isFile() || !entry.name.endsWith(".output")) continue;
          const path = join(tasks, entry.name);
          const stats = await lstat(path).catch(() => undefined);
          if (stats?.isFile()) outputs.push({ path, bytes: stats.size });
        }
      }
  return outputs;
}

export class OutputWatch {
  private kept: (OutputStop & { at: number })[] = [];
  /** Outputs whose programs would not end, told once each. */
  private readonly surviving = new Set<string>();
  /**
   * The size each output at the limit had after its last stop. Only one that
   * grew since is looked at again, so a crewmate can read the file it was told about.
   */
  private readonly settled = new Map<string, number>();
  private sequence = 0;
  private looking = false;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly options: {
      /** The open tasks whose crewmates run on this computer, with their temporary folders. */
      tasks: () => OutputTask[];
      groups: Pick<ShellGroups, "of">;
      limitBytes?: number;
      now?: () => number;
    },
  ) {}

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  start(): () => void {
    this.timer ??= setInterval(() => void this.look(), OUTPUT_WATCH_INTERVAL_MS);
    this.timer.unref?.();
    return () => {
      if (this.timer) clearInterval(this.timer);
      this.timer = undefined;
    };
  }

  /** What the load reading carries: the stops of the last ten minutes, or nothing with none. */
  reading(): OutputStop[] | undefined {
    const now = this.now();
    this.kept = this.kept.filter((stop) => now - stop.at <= STOP_KEEP_MS);
    if (this.kept.length === 0) return undefined;
    return this.kept
      .slice(-OUTPUT_STOPS_MAX)
      .map(({ at, ...stop }) => ({ ...stop, agoMs: Math.max(0, now - at) }));
  }

  /** One look at every open task's saved outputs. A look still ending programs keeps the next one out. */
  async look(): Promise<void> {
    if (this.looking) return;
    this.looking = true;
    try {
      const limit = this.options.limitBytes ?? OUTPUT_LIMIT_BYTES;
      for (const task of this.options.tasks())
        for (const output of await savedOutputs(task.temp))
          if (output.bytes >= limit && output.bytes !== this.settled.get(output.path))
            await this.stop(task, output, limit);
    } catch (error) {
      console.warn("[crew] A look at the crew's saved output failed.", error);
    } finally {
      this.looking = false;
    }
  }

  private async stop(
    task: OutputTask,
    output: { path: string; bytes: number },
    limitBytes: number,
  ): Promise<void> {
    const ended = new Set<string>();
    let left: FolderHolder[] = [];
    for (let pass = 0; pass < PASSES && left.length === 0; pass++) {
      const holders = await this.holders(task.taskId, output.path);
      if (!holders) break;
      this.settled.set(output.path, output.bytes);
      if (holders.length === 0) break;
      const outcomes = await Promise.all(holders.map((holder) => endHolder(holder)));
      left = holders.filter((_, index) => outcomes[index]?.outcome === "survived");
      for (const { name, outcome } of outcomes)
        if (outcome === "ended" || outcome === "killed") ended.add(name);
    }
    const bytes = (await lstat(output.path).catch(() => undefined))?.size ?? output.bytes;
    if (this.settled.has(output.path)) this.settled.set(output.path, bytes);
    if (ended.size === 0 && (left.length === 0 || this.surviving.has(output.path))) return;
    if (left.length > 0) this.surviving.add(output.path);
    this.sequence += 1;
    this.kept.push({
      id: `${RUN}-${this.sequence}`,
      taskId: task.taskId,
      output: relative(task.temp, output.path).split(sep).join("/").slice(-400),
      programs: [...new Set([...ended, ...left.map(({ name }) => name)])]
        .slice(0, PROGRAMS_NAMED_MAX)
        .map((name) => name.slice(0, 64)),
      bytes,
      limitBytes,
      ...(left.length > 0 ? { left: left.length } : {}),
      agoMs: 0,
      at: this.now(),
    });
  }

  /** The task's own programs holding the output open that the app may end, or null when unreadable. */
  private async holders(taskId: string, path: string): Promise<FolderHolder[] | null> {
    const rows = await readProcesses();
    if (!rows) return null;
    const mayEnd = eligibility(rows);
    const byPid = new Map(rows.map((row) => [row.pid, row]));
    const named =
      hostPlatform() === "win32"
        ? this.windowsHolders(taskId, path, byPid)
        : await writersOf(path, rows);
    if (!named) return null;
    return [...named].flatMap(([pid, name]) => {
      const row = byPid.get(pid);
      return row && mayEnd(pid, row.started) ? [{ pid, started: row.started, name }] : [];
    });
  }

  private windowsHolders(
    taskId: string,
    path: string,
    byPid: ReadonlyMap<number, ProcessReading>,
  ): Map<number, string> | null {
    const users = readWindowsFileUsers(path);
    if (!users) return null;
    const crew = windowsJobs.crewTasks();
    const ownerOf = (group: number) =>
      this.options.groups.of(group)?.owner ?? crew.get(group)?.owner;
    const own = users.filter((pid) => {
      const row = byPid.get(pid);
      if (!row) return false;
      const groups = [row.group, ...(row.outerGroups ?? []).map(({ group }) => group)];
      return groups.some((group) => group > 0 && ownerOf(group) === taskId);
    });
    const places = readWindowsPlaces(own, { image: true });
    return new Map(
      own.map((pid) => {
        const image = places?.get(pid)?.image;
        return [pid, image ? programName(image) : "program"];
      }),
    );
  }
}

async function writersOf(
  path: string,
  rows: readonly ProcessReading[],
): Promise<Map<number, string>> {
  const file = await lstat(path, { bigint: true }).catch(() => undefined);
  if (!file) return new Map();
  const open = await readDiskOpenFiles(rows);
  return new Map(
    open
      .filter(({ write, inode, device }) => write && inode === file.ino && device === file.dev)
      .map(({ pid, program }) => [pid, basename(program)]),
  );
}

/**
 * Starts the watch for one computer's open tasks. A launch whose resources are
 * stand-ins (a journey) starts none. The run that starts it calls `stop` as it
 * ends, so its timer never outlives that run.
 */
export function startOutputWatch(options: {
  isolated: boolean;
  tasks: () => OutputTask[];
  groups: Pick<ShellGroups, "of">;
}): { outputStops: () => OutputStop[] | undefined; stop: () => void } {
  if (options.isolated) return { outputStops: () => undefined, stop: () => undefined };
  const watch = new OutputWatch(options);
  return { outputStops: () => watch.reading(), stop: watch.start() };
}
