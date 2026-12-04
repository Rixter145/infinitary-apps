import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { cpus, getPriority, constants as osConstants } from "node:os";
import { setTimeout as pause } from "node:timers/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hostEnv } from "../hostEnv";
import { WindowsCrewJob } from "./windowsCrewJob";
import { WindowsJobs } from "./windowsProcesses";

// Each measurement spans a few seconds of busy programs.
vi.setConfig({ testTimeout: 90_000 });

/**
 * The approved lag plan's Windows check: the crew job's limit holds a busy
 * program under the cap, and its programs run below normal priority although
 * each joins a job of its own inside it. Fixture: real Node programs that
 * spin, put in real jobs the way a crew shell is, and the job's own count of
 * the processor time they used. Failure: a wrong limit structure, a program
 * that nests outside the crew job or a cap that does not clear shows in that
 * count or in the priority Windows reports. Windows only: no other system has
 * these jobs.
 */
const windows = process.platform === "win32";

/** Low enough that a few busy programs exceed it on any computer. */
const CAP_PERCENT = 5;
const SPAN_MS = 4_000;

const children: ChildProcess[] = [];
afterEach(() => {
  for (const child of children.splice(0)) child.kill();
});

/** A program that, once told to, keeps one processor busy until it is killed. */
async function spinner(jobs: WindowsJobs): Promise<number> {
  const child = spawn(
    process.execPath,
    ["-e", "process.stdin.once('data',()=>{for(;;){}});console.log('ready')"],
    { env: hostEnv(), stdio: ["pipe", "pipe", "inherit"], detached: true, windowsHide: true },
  );
  children.push(child);
  if (!child.stdout || !child.pid) throw new Error("The program did not start");
  await once(child.stdout, "data");
  expect(jobs.lead(child.pid)).toMatch(/^win:\d+$/);
  child.stdin?.write("go\n");
  return child.pid;
}

/** The share of all processors, in percent, the crew job's programs used over a span. */
async function usedPercent(crew: WindowsCrewJob): Promise<number> {
  const before = crew.usedMs();
  const from = performance.now();
  await pause(SPAN_MS);
  const after = crew.usedMs();
  if (before === null || after === null) throw new Error("The job's processor time is unread");
  return ((after - before) / (performance.now() - from) / cpus().length) * 100;
}

describe.skipIf(!windows)("the Windows crew job", () => {
  it("holds busy programs under its cap, lets them rise once it clears and caps them again", async () => {
    const crew = new WindowsCrewJob();
    const jobs = new WindowsJobs(crew);
    expect(crew.cap(CAP_PERCENT)).toBe(true);
    // Enough programs to use several times the cap between them.
    const count = Math.max(2, Math.ceil(cpus().length / 6));
    for (let program = 0; program < count; program += 1) {
      const pid = await spinner(jobs);
      expect(getPriority(pid)).toBe(osConstants.priority.PRIORITY_BELOW_NORMAL);
    }
    await pause(1_000);
    const capped = await usedPercent(crew);
    expect(crew.cap(null)).toBe(true);
    const free = await usedPercent(crew);
    expect(crew.cap(CAP_PERCENT)).toBe(true);
    await pause(1_000);
    const again = await usedPercent(crew);
    console.info("Crew job use, percent of all processors", { count, capped, free, again });
    expect(capped).toBeGreaterThan(CAP_PERCENT / 2);
    expect(capped).toBeLessThan(CAP_PERCENT * 1.2);
    expect(free).toBeGreaterThan(CAP_PERCENT * 1.5);
    expect(again).toBeLessThan(CAP_PERCENT * 1.2);
  });
});
