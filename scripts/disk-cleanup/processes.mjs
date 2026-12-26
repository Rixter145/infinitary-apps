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
  "  Select-Object ProcessId, ParentProcessId, CommandLine, ExecutablePath)",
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
    parent: row.ParentProcessId,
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
    // The program's own name may hold spaces and brackets; the fields start after the last one.
    const stat = read(() => readFileSync(`${base}/stat`, "utf8")) ?? "";
    rows.push({
      pid: Number(name),
      parent: Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]),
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

const PACKAGE_PROGRAM = /^(pip3?|uvx?|npm|npx|pnpm|pnpx|yarn|bunx?)(\.exe|\.cmd|\.c?js|\.mjs|-cli\.js)?$/i;
const INTERPRETER = /^(node|python[\d.]*)(\.exe)?$/i;
const INSTALLS = new Set([
  "install",
  "i",
  "ci",
  "clean-install",
  "install-clean",
  "ic",
  "add",
  "sync",
  "update",
  "upgrade",
  "lock",
]);
// These fetch a program and then stay for as long as it runs.
const LAUNCHERS = new Set(["npx", "uvx", "pnpx", "bunx"]);
const LAUNCHING = new Set(["exec", "x", "dlx", "create", "uvx"]);
const RUNNING = new Set(["run", "run-script", "test", "start"]);
// Runs the package manager named next inside its own process.
const COREPACK = /^corepack(\.exe|\.cmd|\.c?js)?$/i;
const YARN_VALUED =
  /^--(cwd|cache-folder|global-folder|link-folder|modules-folder|mutex|network-concurrency|network-timeout|registry)$/;
const YARN_ANSWERS = /^(-v|--version|-h|--help)$/;

const programName = (word = "") => word.split(/[\\/]/).pop();

/** Yarn installs when it is given no command, whatever flags it has. */
const isBareYarn = (args) =>
  args.every(
    (word, at) =>
      !YARN_ANSWERS.test(word) && (word.startsWith("-") || YARN_VALUED.test(args[at - 1] ?? "")),
  );

/**
 * "install", "launch" or null, judged by the program itself: a shell, queue or
 * agent whose command line only names an install is not one.
 */
function installKind(command) {
  // Windows may leave the program's own path unquoted although it holds spaces.
  const bare = /^[a-z]:\\[^"]*?\.exe(?=\s|$)/i.exec(command)?.[0];
  const rest = command.slice(bare?.length ?? 0);
  let words = [...rest.matchAll(/"([^"]*)"|(\S+)/g)].map((match) => match[1] ?? match[2]);
  if (bare) words.unshift(bare);
  if (INTERPRETER.test(programName(words[0]))) {
    const script = words.findIndex((word, at) => at > 0 && !word.startsWith("-"));
    words = script < 0 ? [] : words.slice(script);
  }
  if (COREPACK.test(programName(words[0]))) {
    // Corepack takes the version to use in the name, as in `pnpm@9.1.0`.
    words = words.slice(1).map((word, at) => (at === 0 ? word.replace(/@.*$/, "") : word));
  }
  const program = PACKAGE_PROGRAM.exec(programName(words[0]))?.[1].toLowerCase();
  if (!program) return null;
  if (LAUNCHERS.has(program)) return "launch";
  for (const [at, word] of words.entries()) {
    if (at === 0) continue;
    if (INSTALLS.has(word)) return "install";
    if (LAUNCHING.has(word) || (word === "run" && words[at - 1] === "tool")) return "launch";
    if (RUNNING.has(word)) return null;
  }
  return program === "yarn" && isBareYarn(words.slice(1)) ? "install" : null;
}

/** A launcher is still installing until it has started the program it fetched. */
export function installRunning(processes) {
  // Windows gives a program with no console of its own a console host as a child.
  const started = new Set(
    processes.filter((row) => !/conhost\.exe/i.test(row.command)).map((row) => row.parent),
  );
  return processes.some((row) => {
    const kind = installKind(row.command);
    return kind === "install" || (kind === "launch" && !started.has(row.pid));
  });
}

export function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code !== "ESRCH";
  }
}
