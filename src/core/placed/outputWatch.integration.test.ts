import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { afterEach, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { JobManager } from "../jobs/jobManager";
import { OutputWatch } from "./outputWatch";
import { ShellGroups } from "./shellGroups";

// Three Node programs, three shells and a few process-table readings.
vi.setConfig({ testTimeout: 60_000 });

/**
 * Issue #55: a program a Claude crewmate's finished command left running with
 * `&` wrote its saved output to 97.3 GB. Past the limit the app stops it and
 * keeps what it stopped for its crewmate. Fixture: the command runs in a real
 * crewmate shell (`JobManager`) and writes the file where the client keeps
 * it, with a limit of 1 MB in place of 20 GB. Failure: the writer runs on, a
 * program of another task that has the file open ends with it, the stop is
 * told twice, or a crewmate reading the file afterwards is stopped too.
 */
const LIMIT_BYTES = 1024 * 1024;
/** The writer stops here and only stays running, so a failed case never fills the disk. */
const WRITER_BOUND_BYTES = 4 * LIMIT_BYTES;

const pids: number[] = [];
afterEach(async () => {
  const left = pids.splice(0).filter(alive);
  for (const pid of left) process.kill(pid);
  await expect.poll(() => left.filter(alive)).toEqual([]);
});

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const shellPath = (path: string) => path.replace(/\\/g, "/");

/** Runs a program from a task's own shell, which ends and leaves it running; answers its number. */
async function leaveRunning(
  jobs: JobManager,
  taskId: string,
  dir: string,
  name: string,
  source: string,
  redirect: string,
): Promise<number> {
  const program = join(dir, `${name}.cjs`);
  const pidFile = join(dir, `${name}.pid`);
  writeFileSync(
    program,
    `${source}
setTimeout(() => process.exit(), 60_000);
require("node:fs").writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));`,
  );
  const outcome = await jobs.run({
    ownerId: taskId,
    command: `"${shellPath(process.execPath)}" "${shellPath(program)}" ${redirect} & echo left it running`,
    // Git Bash outlives the program it left running for a moment, and Windows keeps its folder.
    cwd: tmpdir(),
  });
  expect(outcome).toMatchObject({ kind: "done", exitCode: 0, output: "left it running" });
  await expect
    .poll(() => existsSync(pidFile) && Number(readFileSync(pidFile, "utf8")))
    .toBeTruthy();
  const pid = Number(readFileSync(pidFile, "utf8"));
  pids.push(pid);
  return pid;
}

it("stops a program a command left writing past the limit, once, and nothing else that has the file open", async () => {
  const dir = scratchDir("infinitary-output-watch-");
  const temp = join(dir, "temp");
  const outputs = join(temp, "claude", "890fd5588106615e", "2b1c6f0e", "tasks");
  mkdirSync(outputs, { recursive: true });
  const output = join(outputs, "bfd8vavuz.output");
  const groups = new ShellGroups();
  const jobs = new JobManager({ onExit: () => {}, belowUi: false, shellGroups: groups });
  const watch = new OutputWatch({
    tasks: () => [{ taskId: "795ec4ec", temp }],
    groups,
    limitBytes: LIMIT_BYTES,
  });

  const writer = await leaveRunning(
    jobs,
    "795ec4ec",
    dir,
    "writer",
    `const chunk = Buffer.alloc(64 * 1024, "still going\\n");
let written = 0;
setInterval(() => {
  if (written >= ${WRITER_BOUND_BYTES}) return;
  written += require("node:fs").writeSync(1, chunk);
}, 5);`,
    `> "${shellPath(output)}" 2>&1`,
  );
  const reads = `require("node:fs").openSync(${JSON.stringify(output)}, "r");`;
  const outsider = await leaveRunning(jobs, "0d0e0f10", dir, "outsider", reads, "> /dev/null 2>&1");

  await expect.poll(() => statSync(output).size, { timeout: 20_000 }).toBeGreaterThan(LIMIT_BYTES);
  await watch.look();

  expect(alive(writer)).toBe(false);
  expect(alive(outsider)).toBe(true);
  const size = statSync(output).size;
  const [stop, ...others] = watch.reading() ?? [];
  expect(others).toEqual([]);
  expect(stop).toMatchObject({
    taskId: "795ec4ec",
    output: "claude/890fd5588106615e/2b1c6f0e/tasks/bfd8vavuz.output",
    bytes: size,
    limitBytes: LIMIT_BYTES,
  });
  // The shell that left the program running may hold the file too, and Git Bash does.
  expect(stop?.programs).toContain(basename(process.execPath));
  expect(stop).not.toHaveProperty("left");

  // The crewmate was told to read what it needs: a program of its own may have the file open now.
  const reader = await leaveRunning(jobs, "795ec4ec", dir, "reader", reads, "> /dev/null 2>&1");
  await pause(500);
  await watch.look();
  expect(alive(reader)).toBe(true);
  expect(watch.reading()).toHaveLength(1);
  expect(statSync(output).size).toBe(size);
});
