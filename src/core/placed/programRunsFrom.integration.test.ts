import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { afterEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { removePurgedFolders } from "../orchestrator/purgedFolders";
import { appPathsFor } from "../paths";
import { removeTaskLeftovers } from "../tasks/taskLeftovers";
import { provisionTaskTemp, removeOwnedTempFolder, TEMP_DIR_NAME } from "../tasks/taskTemp";
import { WorkspaceService } from "../workspace/workspaceService";

/**
 * Issue #54: a folder a program runs from is skipped and tried again later.
 * A real program runs from a closed task's temporary folder, as an older copy
 * of the app unpacked there does.
 */
const running: ChildProcess[] = [];

async function end(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const gone = once(child, "exit");
  child.kill();
  await gone;
}

afterEach(async () => {
  await Promise.all(running.splice(0).map(end));
});

/** A closed task's folder whose temporary folder holds a running program. */
async function taskRunningFromTemp() {
  const root = scratchDir("infinitary-running-from-");
  const task = join(root, "crewmates", "task");
  provisionTaskTemp(task);
  const app = join(task, TEMP_DIR_NAME, "old-version");
  mkdirSync(app, { recursive: true });
  const program = join(app, "app.exe");
  copyFileSync(process.execPath, program);
  const beside = join(app, "app.pak");
  writeFileSync(beside, "what the program still reads\n");
  const child = spawn(program, ["-e", "setInterval(() => {}, 1000)"], {
    cwd: root,
    stdio: "ignore",
  });
  running.push(child);
  await once(child, "spawn");
  const workspace = new WorkspaceService(appPathsFor(join(root, "data")));
  return { root, task, temp: join(task, TEMP_DIR_NAME), program, beside, child, workspace };
}

describe.runIf(process.platform === "win32")(
  "a folder a program runs from",
  { timeout: 10_000 },
  () => {
    it("is neither moved nor deleted until the program ends", async () => {
      const at = await taskRunningFromTemp();
      const trash = join(at.root, "trash");
      const remove = () =>
        removeOwnedTempFolder(at.task, trash, "task", (dir) =>
          at.workspace.deleteInBackground(dir),
        );

      expect(await remove()).toEqual({
        status: "pending",
        bytes: 0,
        reason: m.taskTempProgramRunning(),
      });
      await expect(
        removeTaskLeftovers(at.task, trash, "task", new Set(), () => {}),
      ).rejects.toThrow("A program is running");
      await expect(
        at.workspace.removeTaskWorktree({
          taskId: "task",
          cwd: at.temp,
          branch: "inf/task",
          repoDir: join(at.root, "repo"),
        }),
      ).rejects.toThrow("A program is running");
      at.workspace.deleteInBackground(at.task);
      await at.workspace.deletionsSettled();
      expect([existsSync(at.program), existsSync(at.beside)]).toEqual([true, true]);

      await end(at.child);
      expect((await remove()).status).toBe("removed");
      await at.workspace.deletionsSettled();
      expect(existsSync(at.temp)).toBe(false);
    });

    it("keeps a purged task's folder held for the next start", async () => {
      const at = await taskRunningFromTemp();
      const held = new Set<string>();

      const refusals = await removePurgedFolders([{ taskId: "task", dir: at.task }], [], 1000, {
        hold: (ids) => {
          for (const id of ids) held.add(id);
        },
        release: (id) => {
          held.delete(id);
        },
      });

      expect(refusals).toHaveLength(1);
      expect([...held]).toEqual(["task"]);
      expect(existsSync(at.beside)).toBe(true);
    });
  },
);
