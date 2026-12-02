import { realpathSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { hostPlatform } from "../platform";

/**
 * A Claude config folder with its links resolved. A folder that does not
 * exist yet is resolved through its nearest parent that does, so the
 * spelling does not change once the folder is made.
 */
export function resolvedFolder(path: string): string {
  const absolute = resolve(path);
  let real = absolute;
  const missing: string[] = [];
  for (let at = absolute; ; ) {
    try {
      real = join(realpathSync.native(at), ...missing.reverse());
      break;
    } catch {
      const parent = dirname(at);
      if (parent === at) break;
      missing.push(at.slice(parent.length).replace(/^[\\/]+/, ""));
      at = parent;
    }
  }
  return real;
}

/**
 * The one key every lease, cache and comparison uses for a folder: links
 * resolved, and one letter case on Windows, where the file system ignores
 * case.
 */
export function folderKey(path: string): string {
  const real = resolvedFolder(path);
  return hostPlatform() === "win32" ? real.toLowerCase() : real;
}

/** Whether two spellings name the same folder. */
export function sameFolder(a: string, b: string): boolean {
  return folderKey(a) === folderKey(b);
}

/**
 * The folder a registry row names: absolute is a folder the person already
 * had (adopted), relative is one Infinitary made inside the account's own
 * vault folder.
 */
export function folderOfRow(vaultDir: string, stored: string): string {
  return isAbsolute(stored) ? stored : join(vaultDir, stored);
}
