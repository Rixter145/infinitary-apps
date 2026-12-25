import { spawnSync } from "node:child_process";
import { closeSync, openSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { basename } from "node:path";
import { isWithin } from "./paths.mjs";

/**
 * Windows lists no open handles without administrator rights, so this reads
 * each program's file and command line. A loaded library is caught by
 * `loadedReason`, and a file held open or a working folder when the delete
 * renames the folder first. PowerShell's own module list is left out: it
 * takes half a minute, and every delete reads the programs again.
 */
const WINDOWS_QUERY = [
  "$ErrorActionPreference = 'Stop'",
  "[Console]::OutputEncoding = [Text.Encoding]::UTF8",
  "ConvertTo-Json -Compress -InputObject @(Get-CimInstance Win32_Process |",
  "  Select-Object ProcessId, CommandLine, ExecutablePath)",
].join("\n");

function windowsProcesses() {
  const run = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", WINDOWS_QUERY],
    { encoding: "utf8", timeout: 120_000, maxBuffer: 256 * 1024 * 1024 },
  );
  if (run.status !== 0) throw new Error("Windows would not list the running programs");
  return JSON.parse(run.stdout).map((row) => ({
    pid: row.ProcessId,
    command: row.CommandLine ?? "",
    paths: [row.ExecutablePath].filter(Boolean),
  }));
}

/** Another user's process shows only its command line, which is all there is to read of it. */
function linuxProcesses() {
  const rows = [];
  for (const name of readdirSync("/proc")) {
    if (!/^\d+$/.test(name)) continue;
    const base = `/proc/${name}`;
    const read = (get) => {
      try {
        return get();
      } catch {
        return null;
      }
    };
    const link = (path) => read(() => readlinkSync(path));
    const paths = [link(`${base}/cwd`), link(`${base}/exe`), link(`${base}/root`)];
    for (const fd of read(() => readdirSync(`${base}/fd`)) ?? []) {
      paths.push(link(`${base}/fd/${fd}`));
    }
    for (const line of (read(() => readFileSync(`${base}/maps`, "utf8")) ?? "").split("\n")) {
      const at = line.indexOf("/");
      if (at >= 0) paths.push(line.slice(at));
    }
    const command = read(() => readFileSync(`${base}/cmdline`, "utf8")) ?? "";
    rows.push({
      pid: Number(name),
      command: command.replaceAll("\0", " "),
      paths: paths.filter(Boolean).map((path) => path.replace(/ \(deleted\)$/, "")),
    });
  }
  return rows;
}

/** Throws when the running programs cannot be listed: then nothing is known to be unused. */
export function runningProcesses() {
  if (process.platform !== "win32" && process.platform !== "linux") {
    throw new Error("running programs can only be read on Windows and Linux");
  }
  const rows = process.platform === "win32" ? windowsProcesses() : linuxProcesses();
  if (!rows.some((row) => row.pid === process.pid)) {
    throw new Error("the list of running programs does not hold this one");
  }
  return rows.filter((row) => row.pid !== process.pid);
}

const slashed = (text) =>
  process.platform === "win32" ? text.replaceAll("\\", "/").toLowerCase() : text;

/** Why something is using `dir`, or null. */
export function useReason(dir, processes) {
  const named = slashed(dir);
  // The folder's name followed by a path or an argument's end, not by more of a longer name.
  const mention = new RegExp(`${named.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[/"'\\s;:,=])`);
  for (const row of processes) {
    if (row.paths.some((path) => isWithin(dir, path))) return `program ${row.pid} is using it`;
    if (mention.test(slashed(row.command))) return `program ${row.pid} was started naming it`;
  }
  if (process.platform === "linux") {
    for (const line of readFileSync("/proc/self/mountinfo", "utf8").split("\n")) {
      const point = line.split(" ")[4];
      if (point && isWithin(dir, point)) return "something is mounted in it";
    }
  }
  return null;
}

/**
 * Windows refuses write access to a program or library while any process has
 * it loaded, though it lets the folder above be renamed. Opening changes
 * nothing. Linux names loaded files in /proc, which `useReason` reads.
 */
export function loadedReason(images) {
  for (const image of images) {
    try {
      closeSync(openSync(image, "r+"));
    } catch (error) {
      return `${basename(image)} is loaded by a program or cannot be checked (${error.code})`;
    }
  }
  return null;
}

const INSTALLER =
  /(^|[\\/\s"'])((pip3?|uv|npm|npm-cli\.js|pnpm(\.c?js)?|yarn|bun)(\.exe|\.cmd)?["']?\s+([^\n]*?\s)?(install|i|ci|add|sync|update|upgrade|dlx|create|lock)(\s|$)|(npx|uvx)(\.exe|\.cmd|-cli\.js)?["']?\s)/;

export const installRunning = (processes) => processes.some((row) => INSTALLER.test(row.command));

export function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code !== "ESRCH";
  }
}
