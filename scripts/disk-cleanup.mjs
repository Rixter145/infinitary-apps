/**
 * Removes finished agent leftovers and unused cache entries, by fixed rules
 * and with no model (docs/disk-cleanup.md). Plain Node, no install: copy this
 * file and the folder beside it.
 *
 *   node disk-cleanup.mjs run --settings <file>            lists, changes nothing
 *   node disk-cleanup.mjs run --settings <file> --apply    deletes, once approved
 *                              (--limit-minutes <n>: stop starting on folders, 120)
 *   node disk-cleanup.mjs approve --settings <file>        records the approval
 *   node disk-cleanup.mjs schedule --settings <file>       registers the daily run
 *   node disk-cleanup.mjs check --settings <file>          Windows: did its last start succeed
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isAlive, runningProcesses } from "./disk-cleanup/processes.mjs";
import { readRecords } from "./disk-cleanup/records.mjs";
import {
  busySkips,
  lastWindowsStart,
  schedule,
  startProblems,
} from "./disk-cleanup/schedule.mjs";
import { judge, listFolder, remove } from "./disk-cleanup/sweep.mjs";
import {
  boundFolders,
  CACHE_TOOLS,
  cleanCaches,
  cleanDocker,
  dockerClient,
  engineIsDown,
} from "./disk-cleanup/tools.mjs";

const HOLDS = ["task-temp", "task-copies", "hermes-copies", "other"];

/** A run or check whose only shortfall is a busy cache, which the next run tries again. */
const BUSY_EXIT = 75;

/** A settings file that says anything this cannot read is refused whole. */
export function readSettings(file) {
  const settings = JSON.parse(readFileSync(file, "utf8"));
  const absolute = (path, where) => {
    if (typeof path !== "string" || !isAbsolute(path)) {
      throw new Error(`${where} must be a full path`);
    }
    return resolve(path);
  };
  const only = (value, known) => {
    const unknown = Object.keys(value ?? {}).filter((name) => !known.includes(name));
    if (unknown.length > 0) throw new Error(`the settings name ${unknown.join(", ")}, unknown here`);
  };
  only(settings, ["reportDir", "records", "folders", "keep", "caches", "docker"]);
  only(settings.records, ["infinitary", "hermes"]);
  for (const folder of settings.folders ?? []) only(folder, ["path", "holds"]);
  for (const cache of settings.caches ?? []) only(cache, ["tool", "command"]);
  only(settings.docker, ["command", "testStacks", "volumes"]);
  for (const volume of settings.docker?.volumes ?? []) only(volume, ["name", "task"]);
  const records = settings.records ?? {};
  return {
    reportDir: absolute(settings.reportDir, "reportDir"),
    records: {
      infinitary: records.infinitary && absolute(records.infinitary, "records.infinitary"),
      hermes: records.hermes?.map((path) => absolute(path, "records.hermes")),
    },
    folders: (settings.folders ?? []).map((folder) => {
      if (!HOLDS.includes(folder.holds)) {
        throw new Error(`a folder's "holds" must be one of ${HOLDS.join(", ")}`);
      }
      return { holds: folder.holds, path: absolute(folder.path, "a folder's path") };
    }),
    keep: (settings.keep ?? []).map((path) => absolute(path, "keep")),
    caches: (settings.caches ?? []).map((cache) => {
      if (!(cache.tool in CACHE_TOOLS)) {
        throw new Error(`a cache's "tool" must be one of ${Object.keys(CACHE_TOOLS).join(", ")}`);
      }
      return cache;
    }),
    docker: settings.docker,
  };
}

const approvalFile = (settingsFile) => `${settingsFile}.approval.json`;

/** An approval covers one computer and the rules as they read when it was given. */
const digest = (settings) => createHash("sha256").update(JSON.stringify(settings)).digest("hex");

export function isApproved(settingsFile, settings) {
  try {
    const approval = JSON.parse(readFileSync(approvalFile(settingsFile), "utf8"));
    return approval.computer === hostname() && approval.settings === digest(settings);
  } catch {
    return false;
  }
}

/**
 * Whether the process a lock names is still a cleanup run. A run that died
 * leaves its lock, and Windows soon gives its process id to another program.
 */
function holdsLock(pid) {
  if (!isAlive(pid)) return false;
  try {
    return runningProcesses().some((row) => row.pid === pid && /disk-cleanup/.test(row.command));
  } catch {
    // Unreadable, as on macOS: take the live process for the run.
    return true;
  }
}

/**
 * Each drive's free bytes: every drive letter on Windows, each mounted device
 * on Linux. A drive that cannot be read, such as an empty reader, is left out.
 */
function freeSpace() {
  let drives = [];
  if (process.platform === "win32") {
    drives = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((letter) => `${letter}:\\`);
  } else if (process.platform === "linux") {
    const devices = new Map();
    for (const line of readFileSync("/proc/mounts", "utf8").split("\n")) {
      const [device, point, type] = line.split(" ");
      // squashfs mounts are read-only package images, always full.
      if (device.startsWith("/dev/") && type !== "squashfs" && !devices.has(device)) {
        devices.set(device, point);
      }
    }
    drives = [...devices.values()];
  }
  const free = {};
  for (const drive of drives) {
    try {
      const { bavail, bsize } = statfsSync(drive);
      free[drive] = bavail * bsize;
    } catch {
      // Not there.
    }
  }
  return free;
}

function takeLock(dir) {
  const file = join(dir, "running.lock");
  try {
    writeFileSync(file, String(process.pid), { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    if (holdsLock(Number(readFileSync(file, "utf8")))) throw new Error("a run is already going");
    writeFileSync(file, String(process.pid));
  }
  return () => rmSync(file, { force: true });
}

function sweep(settings, { apply, approved, minutes, result }) {
  // Every program the run starts has its own time limit; this bounds how many it starts.
  const deadline = Date.now() + minutes * 60_000;
  const late = () => Date.now() >= deadline;
  const limit = `the run reached its ${minutes}-minute limit`;
  let unreached = 0;
  const records = readRecords(settings.records);
  result.problems.push(...records.problems);
  const deleting = apply && approved && records.problems.length === 0;
  result.mode = deleting ? "delete" : "list";
  if (apply && !approved) {
    result.problems.push("no approval is recorded for these settings on this computer");
  }
  const docker = settings.docker && dockerClient(settings.docker.command);
  // "none" holds no folder: no engine, or one that is not running, runs no container.
  let engine = docker ? "up" : "none";
  if (docker) {
    try {
      docker.call("version", "--format", "{{.Server.Version}}");
    } catch (error) {
      engine = engineIsDown(error) ? "none" : "unknown";
      result.problems.push(`Docker did not answer, so it was left alone: ${error.message}`);
    }
  }
  const taskFolders = settings.folders
    .filter((folder) => folder.holds === "task-temp" || folder.holds === "task-copies")
    .map((folder) => folder.path);
  if (docker && engine === "up") {
    try {
      cleanDocker(settings.docker, {
        deleting,
        records,
        taskFolders,
        now: Date.now(),
        results: result.docker,
      });
    } catch (error) {
      result.problems.push(`Docker cleanup stopped: ${error.message}`);
    }
  }

  // A listing run reads the records and running programs once. A deleting run
  // reads them afresh for each folder, whose one judgment comes right before its delete.
  let seen;
  const context = () => ({
    records: deleting ? readRecords(settings.records) : records,
    keep: settings.keep,
    temporary: settings.folders.map((folder) => folder.path),
    fetch: deleting,
    now: Date.now(),
    processes: () => {
      if (deleting) return runningProcesses();
      seen ??= runningProcesses();
      return seen;
    },
    bound: () => {
      if (engine === "unknown") throw new Error("Docker could not say what containers mount");
      return engine === "up" ? boundFolders(docker) : [];
    },
  });
  const listing = context();
  for (const folder of settings.folders) {
    let listed;
    try {
      listed = listFolder(folder, records);
    } catch (error) {
      result.problems.push(`${folder.path} was skipped: ${error.message}`);
      continue;
    }
    if (listed.missing) result.problems.push(`${folder.path} is not there`);
    for (const candidate of listed.found) {
      if (late()) {
        unreached += 1;
        result.kept.push({ path: candidate.path, reason: limit });
        continue;
      }
      const now = deleting ? context() : listing;
      if (deleting && now.records.problems.length > 0) {
        for (const problem of now.records.problems) {
          if (!result.problems.includes(problem)) result.problems.push(problem);
        }
        result.kept.push({ path: candidate.path, reason: now.records.problems[0] });
        continue;
      }
      let item = judge(folder, candidate, now);
      if (!item.kept && deleting) {
        const done = remove(candidate, now);
        if (!done.removed) item = { ...item, kept: true, reason: done.reason };
        if (done.failed) result.problems.push(`${candidate.path} ${done.reason}`);
      }
      const { kept, ...row } = item;
      if (kept) result.kept.push(row);
      else result[deleting ? "removed" : "wouldRemove"].push(row);
    }
  }
  if (late() && (unreached > 0 || settings.caches.length > 0)) {
    result.problems.push(`${limit}; ${unreached} folders and the caches wait for the next run`);
  } else {
    result.caches = cleanCaches(settings.caches, { deleting, processes: runningProcesses });
  }
  for (const { what, outcome, detail } of [...result.docker, ...result.caches]) {
    if (outcome === "failed") result.problems.push(`${what} failed: ${detail}`);
  }
}

/** One run, whose dated result list is written whether or not it finishes. */
export function run(settingsFile, { apply, minutes }) {
  const settings = readSettings(settingsFile);
  mkdirSync(settings.reportDir, { recursive: true });
  const release = takeLock(settings.reportDir);
  const result = {
    startedAt: new Date().toISOString(),
    finishedAt: null,
    computer: hostname(),
    mode: "list",
    problems: [],
    removed: [],
    wouldRemove: [],
    kept: [],
    caches: [],
    docker: [],
    freeBytes: { before: freeSpace(), after: null },
  };
  const file = join(settings.reportDir, `cleanup-${result.startedAt.replaceAll(":", "-")}.json`);
  try {
    const approved = isApproved(settingsFile, settings);
    sweep(settings, { apply, approved, minutes, result });
    result.finishedAt = new Date().toISOString();
  } catch (error) {
    result.problems.push(`the run failed: ${error.message}`);
    throw error;
  } finally {
    result.freeBytes.after = freeSpace();
    writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
    release();
  }
  return { result, file };
}

const gigabytes = (count) => `${(count / 1e9).toFixed(2)} GB`;

function summary({ result, file }) {
  const bytes = (rows) => gigabytes(rows.reduce((sum, row) => sum + row.bytes, 0));
  const { before, after } = result.freeBytes;
  return [
    result.mode === "delete"
      ? `Removed ${result.removed.length} folders, ${bytes(result.removed)}.`
      : `Listed only: ${result.wouldRemove.length} folders would go, ${bytes(result.wouldRemove)}.`,
    `Kept ${result.kept.length}, ${result.kept.filter((row) => row.doubtful).length} of them for you to judge.`,
    ...Object.keys(before).map(
      (drive) =>
        `Free on ${drive} ${gigabytes(before[drive])} before, ${gigabytes(after[drive] ?? 0)} after.`,
    ),
    ...result.caches
      .filter((cache) => cache.outcome === "skipped")
      .map((cache) => `Busy, the next run tries again: ${cache.what}, ${cache.detail}`),
    ...result.problems.map((problem) => `Problem: ${problem}`),
    `The list: ${file}`,
  ].join("\n");
}

function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      settings: { type: "string" },
      apply: { type: "boolean", default: false },
      name: { type: "string", default: "disk-cleanup" },
      at: { type: "string", default: "03:30" },
      print: { type: "boolean", default: false },
      "limit-minutes": { type: "string", default: "120" },
    },
  });
  const [verb] = positionals;
  if (!values.settings || !["run", "approve", "schedule", "check"].includes(verb)) {
    console.error("usage: disk-cleanup.mjs run|approve|schedule|check --settings <file> [--apply]");
    return 2;
  }
  const settingsFile = resolve(values.settings);
  const settings = readSettings(settingsFile);
  if (verb === "approve") {
    const approval = {
      computer: hostname(),
      settings: digest(settings),
      approvedAt: new Date().toISOString(),
    };
    writeFileSync(approvalFile(settingsFile), `${JSON.stringify(approval, null, 2)}\n`);
    console.log("Recorded. A later change to the settings needs a new approval.");
    return 0;
  }
  if (verb === "check") {
    const start = lastWindowsStart(values.name);
    const problems = startProblems(start, settings.reportDir);
    const skipped = busySkips(start, settings.reportDir);
    const lines = [...problems, ...skipped];
    console.log(lines.join("\n") || "The daily run's last start finished with no problem.");
    if (problems.length > 0) return 1;
    return skipped.length > 0 ? BUSY_EXIT : 0;
  }
  const minutes = Number(values["limit-minutes"]);
  if (!(minutes >= 0)) throw new Error("--limit-minutes must be a number");
  if (verb === "schedule") {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(values.at)) throw new Error("--at must read HH:MM");
    const command = [
      process.execPath,
      fileURLToPath(import.meta.url),
      "run",
      "--settings",
      settingsFile,
      "--apply",
      "--limit-minutes",
      String(minutes),
    ];
    const launcher = join(dirname(command[1]), "disk-cleanup", "hidden-run.exe");
    const registration = { name: values.name, at: values.at, command, launcher };
    console.log(schedule({ ...registration, print: values.print }));
    return 0;
  }
  const done = run(settingsFile, { apply: values.apply, minutes });
  console.log(summary(done));
  if (done.result.problems.length > 0) return 1;
  return done.result.caches.some((cache) => cache.outcome === "skipped") ? BUSY_EXIT : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
