import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { hostEnv } from "../hostEnv";
import { appPathsFor } from "../paths";
import { openInMemoryDatabase } from "../storage/db";
import { seedTask } from "./seedTask";
import { TaskService } from "./taskService";
import { provisionTaskTemp, TaskTempFiles, TEMP_DIR_NAME } from "./taskTemp";

/**
 * Issue #55: a closed task's private temporary session folder, where the
 * Claude client saves its commands' output, goes when the task closes, and
 * nothing a program still has open is deleted. Fixture: the client's folder
 * layout in real tasks' temporary folders and a real program that keeps one
 * output file open. Failure: a closed task's session stays, an open task's
 * goes, or a session in use loses files or is never tried again.
 */
const SESSION = join("claude", "890fd5588106615e", "2b1c6f0e", "tasks");
const SAVED = "first line of the output\n";

function home() {
  const paths = appPathsFor(scratchDir("infinitary-task-temp-sessions-"));
  const tasks = new TaskService({ db: openInMemoryDatabase(), now: () => 1_000, strict: true });
  const temp = new TaskTempFiles({
    paths,
    tasks,
    deleteInBackground: (dir) => rmSync(dir, { recursive: true }),
    now: () => 2_000,
  });
  /** A task whose Claude client saved one command's output; answers the file. */
  const withSession = (id: string, status: "cancelled" | "running"): string => {
    seedTask(tasks, { id, title: id, status });
    const folder = join(paths.crewmatesDir, id);
    provisionTaskTemp(folder);
    const session = join(folder, TEMP_DIR_NAME, SESSION);
    mkdirSync(session, { recursive: true });
    const output = join(session, "bfd8vavuz.output");
    writeFileSync(output, SAVED);
    return output;
  };
  return { paths, tasks, temp, withSession };
}

it("removes a closed task's session folder and keeps an open task's", async () => {
  const { paths, temp, withSession } = home();
  withSession("closed", "cancelled");
  const open = withSession("open", "running");
  await temp.sweep();
  expect(existsSync(join(paths.crewmatesDir, "closed", TEMP_DIR_NAME))).toBe(false);
  expect(readFileSync(open, "utf8")).toBe(SAVED);
});

// Mac and Linux move a folder whose files are open; there the close ends the
// programs that have one open first (docs/leftover-programs.md).
it.skipIf(process.platform !== "win32")(
  "keeps a closed task's session folder whole while a program has its output open, then removes it",
  async () => {
    const { paths, tasks, temp, withSession } = home();
    const output = withSession("closed", "cancelled");
    const holder = spawn(
      process.execPath,
      [
        "-e",
        `require("node:fs").openSync(process.argv[1], "a"); process.stdin.resume(); process.stdin.on("end", () => process.exit(0)); console.log("open");`,
        output,
      ],
      { env: hostEnv(), stdio: ["pipe", "pipe", "inherit"], windowsHide: true },
    );
    onTestFinished(() => {
      holder.kill();
    });
    await once(holder.stdout, "data");

    await temp.sweep();
    expect(readFileSync(output, "utf8")).toBe(SAVED);
    expect(tasks.timeline("closed").map((event) => event.text)).toContain(
      "temporary files kept: safe removal is uncertain",
    );

    holder.stdin.end();
    await once(holder, "exit");
    await temp.sweep();
    expect(existsSync(join(paths.crewmatesDir, "closed", TEMP_DIR_NAME))).toBe(false);
  },
  20_000,
);
