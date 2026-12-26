import { copyFileSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { bundleForElectron, electronBinary } from "../../../tests/helpers/electronBundle";
import { scratchDir } from "../../../tests/helpers/scratchDirs";

/**
 * Issue #54: on Windows the app fully deletes a closed task's folders, `.asar`
 * files included, and never follows a link, by either route: `rm` where the
 * path has it, else the delete inside Electron, whose own file reads show an
 * archive as a folder.
 */
/** Git's `rm`, where this computer has it: the delete tries it first. */
const gitRm = (process.env.PATH ?? "")
  .split(delimiter)
  .find((dir) => dir !== "" && existsSync(join(dir, "rm.exe")));
describe.runIf(process.platform === "win32")("the trash delete on Windows", () => {
  let inElectron: Awaited<ReturnType<typeof bundleForElectron>>;

  beforeAll(async () => {
    inElectron = await bundleForElectron("tests/helpers/deleteTreeProcess.ts");
  });

  /** A closed task's folder holding an app's archive and a junction out of it. */
  function trashedCopy() {
    const root = scratchDir("infinitary-delete-tree-");
    const trashed = join(root, "trashed");
    const resources = join(trashed, "old-version", "resources");
    mkdirSync(resources, { recursive: true });
    copyFileSync(
      join(dirname(electronBinary()), "resources", "default_app.asar"),
      join(resources, "default_app.asar"),
    );
    const outside = join(root, "outside");
    mkdirSync(outside);
    writeFileSync(join(outside, "kept.txt"), "another task's\n");
    symlinkSync(outside, join(trashed, "link"), "junction");
    return { trashed, outside };
  }

  /** The folder went whole, and what its junction pointed at stayed. */
  function deleteLeavesTarget(...route: string[]): void {
    const { trashed, outside } = trashedCopy();

    const deleted = inElectron(trashed, ...route);

    expect(deleted.status, deleted.stderr).toBe(0);
    expect(existsSync(trashed)).toBe(false);
    expect(existsSync(join(outside, "kept.txt"))).toBe(true);
  }

  it("the delete inside Electron removes an app's archive and leaves what a junction points at", () => {
    deleteLeavesTarget("");
  });

  it.skipIf(!gitRm)(
    "Git's rm removes an app's archive and leaves what a junction points at",
    () => {
      deleteLeavesTarget(gitRm as string, "rm-only");
    },
  );
});
