import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { initOverflowDir } from "../overflow";
import { type JobExit, JobManager } from "./jobManager";

vi.setConfig({ testTimeout: 60_000 });

/**
 * Issue #55: a crewmate's background command whose output reaches the limit is
 * stopped and its crewmate is told. A Pi crewmate's command prints through
 * the app. Fixture: a real shell running a Node program that prints past the
 * limit and stays running, with a limit of 1 MB in place of 20 GB. Failure: the program runs on,
 * its output is saved past the limit, its end is told more than once, or the
 * end does not say the app stopped it.
 */
const LIMIT_BYTES = 1024 * 1024;
/** One read of the command's pipe, at most, lands past the limit. */
const PIPE_READ_BYTES = 64 * 1024;
/** The program stops printing here and only stays running, so a failed case never fills the disk. */
const FLOOD_BOUND_BYTES = 4 * LIMIT_BYTES;

beforeAll(() => initOverflowDir(scratchDir("infinitary-output-limit-overflow-")));

let flood: number | undefined;
afterEach(() => {
  if (flood && alive(flood)) process.kill(flood);
});

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

it("stops a command whose output reaches the limit and tells its end once, saying why", async () => {
  const dir = scratchDir("infinitary-output-limit-");
  const pidFile = join(dir, "flood.pid");
  writeFileSync(
    join(dir, "flood.cjs"),
    `require("node:fs").writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
const chunk = "still going\\n".repeat(1000);
let printed = 0;
const print = () => {
  if (printed >= ${FLOOD_BOUND_BYTES}) return;
  printed += chunk.length;
  process.stdout.write(chunk, print);
};
setTimeout(() => process.exit(), 60_000);
print();`,
  );
  const exits: JobExit[] = [];
  const jobs = new JobManager({
    onExit: (exit) => exits.push(exit),
    belowUi: false,
    outputLimitBytes: LIMIT_BYTES,
  });
  const outcome = await jobs.run({
    ownerId: "795ec4ec",
    command: `"${process.execPath.replace(/\\/g, "/")}" flood.cjs`,
    cwd: dir,
    background: true,
  });
  expect(outcome.kind).toBe("job");
  await expect
    .poll(() => existsSync(pidFile) && Number(readFileSync(pidFile, "utf8")), { timeout: 10_000 })
    .toBeTruthy();
  flood = Number(readFileSync(pidFile, "utf8"));
  await expect.poll(() => exits.length, { timeout: 30_000 }).toBe(1);
  await expect.poll(() => alive(flood ?? 0)).toBe(false);
  expect(jobs.hasRunningJobs("795ec4ec")).toBe(false);

  const [exit] = exits;
  // The crewmate did not ask for this stop, so its end must not read as one it did.
  expect(exit).not.toHaveProperty("stopped");
  expect(exit?.tail).toContain("[Infinitary stopped this command: its output reached");
  const saved = /full output: (.+)\]/.exec(exit?.tail ?? "")?.[1];
  if (!saved) throw new Error(`the end names no saved output: ${exit?.tail.slice(0, 300)}`);
  expect(statSync(saved).size).toBeLessThanOrEqual(LIMIT_BYTES + PIPE_READ_BYTES);
});
