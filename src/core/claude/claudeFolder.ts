import { readdirSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, resolve, sep } from "node:path";
import { hostPlatform } from "../platform";
import { OWN_FOLDER_PREFIX } from "./claudeTranscript";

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

/**
 * Whether this computer may hold more than one Claude account. Windows keeps
 * each config folder's login in a file inside that folder, so a second folder
 * is a second login. macOS and Linux keep the one login (docs/claude-client.md,
 * "Several accounts"). `INFINITARY_CLAUDE_FOLDERS=1` is the switch a journey
 * flips to exercise the Windows path on another system.
 */
export function claudeFoldersOffered(env: NodeJS.ProcessEnv = process.env): boolean {
  return hostPlatform() === "win32" || env.INFINITARY_CLAUDE_FOLDERS === "1";
}

/** Whether two folders are the same or one lies inside the other. */
export function foldersOverlap(a: string, b: string): boolean {
  const left = folderKey(a);
  const right = folderKey(b);
  const inside = (outer: string, inner: string) =>
    inner === outer || inner.startsWith(outer.endsWith(sep) ? outer : outer + sep);
  return inside(left, right) || inside(right, left);
}

/** A folder on another computer: its login would not stay beside this one. */
export function isNetworkFolder(path: string): boolean {
  return /^[\\/]{2}/.test(path);
}

export type FolderRefusal = "relative" | "network" | "default" | "overlap" | "connected";

/**
 * Why a folder cannot become another Claude account, or nothing when it can.
 * `taken` is each connected account's folder, the default login's included.
 */
export function refuseFolder(
  folder: string,
  defaultFolder: string,
  taken: readonly string[],
): FolderRefusal | undefined {
  // Network first: macOS and Linux read a share written with backslashes,
  // \\server\share, as relative, and the person still meant another computer.
  if (isNetworkFolder(folder)) return "network";
  if (!isAbsolute(folder)) return "relative";
  if (sameFolder(folder, defaultFolder)) return "default";
  if (taken.some((other) => sameFolder(folder, other))) return "connected";
  if ([defaultFolder, ...taken].some((other) => foldersOverlap(folder, other))) return "overlap";
  return undefined;
}

/**
 * The folders on this computer that may hold another signed-in Claude Code
 * login: any `.claude-*` folder in the home folder, and the one
 * CLAUDE_CONFIG_DIR names. A folder named as an account's own
 * (`OWN_FOLDER_PREFIX`) is Infinitary's, deleted with its account, so it is
 * never one to adopt. Whether each is signed in is for the caller to read.
 */
export function candidateClaudeFolders(home: string, env: NodeJS.ProcessEnv): string[] {
  const found: string[] = [];
  try {
    for (const entry of readdirSync(home, { withFileTypes: true })) {
      if (
        entry.isDirectory() &&
        /^\.claude-.+/.test(entry.name) &&
        !entry.name.startsWith(OWN_FOLDER_PREFIX)
      )
        found.push(join(home, entry.name));
    }
  } catch {
    // An unreadable home folder offers nothing found.
  }
  const named = env.CLAUDE_CONFIG_DIR?.trim();
  if (named && isAbsolute(named) && !found.some((other) => sameFolder(other, named)))
    found.push(named);
  return found;
}
