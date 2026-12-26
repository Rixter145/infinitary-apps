import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { programRunsFrom } from "../placed/folderHolders";
import { rm } from "../plainFs";
import { atUtilityQos } from "../utilityQos";

const execFileAsync = promisify(execFile);

/**
 * `rm -rf` below the UI (../utilityQos.ts), with the in-process delete as the
 * fallback. A folder a program runs from stays whole for a later pass.
 */
export async function deleteTree(dir: string): Promise<void> {
  if (!(await programRunsFrom([dir]))) await removeTree(dir);
}

/** The delete alone, for a caller that has asked about its folders already. */
export async function removeTree(dir: string): Promise<void> {
  const command = atUtilityQos("rm", ["-rf", dir]);
  try {
    await execFileAsync(command.file, command.args);
  } catch {
    await rm(dir, { recursive: true, force: true });
  }
}
