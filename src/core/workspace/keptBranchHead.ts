import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

/**
 * How long an answer stands while the repository's own files stay as they
 * were. The read is asked again this often; the project-files reader under it
 * asks git only when a ref or origin's `HEAD` moved (`projectFilesHeads.ts`), so
 * a change git answers from what those files do not hold, such as the person's
 * global or included config (a `url.insteadOf`, say), shows only then.
 */
export const KEPT_HEAD_MS = 10 * 60_000;

/**
 * A read of a repository's default-branch commit that asks git again only
 * when the answer may have changed. On Windows each git call starts three
 * processes, so a look every minute at every project must start none while
 * nothing moved. A read that fetches always asks git.
 */
export function keptBranchHead(
  read: (repoDir: string, fetch: boolean) => Promise<string>,
  now: () => number,
): (repoDir: string, fetch: boolean) => Promise<string> {
  const kept = new Map<string, { files: string; head: string; readAt: number }>();
  return async (repoDir, fetch) => {
    if (fetch) return read(repoDir, true);
    // Taken before git runs: a change landing while git answers then differs
    // from what is kept, and the next look reads it.
    const files = await refFiles(repoDir).catch(() => null);
    const last = kept.get(repoDir);
    if (last && files === last.files && now() - last.readAt < KEPT_HEAD_MS) return last.head;
    kept.delete(repoDir);
    const readAt = now();
    const head = await read(repoDir, false);
    if (files !== null) kept.set(repoDir, { files, head, readAt });
    return head;
  };
}

/**
 * A digest of the files in a repository that decide which commit its default
 * branch is at (`WorkspaceService.dispatchBase` without a fetch): its config,
 * what is checked out, `origin/HEAD`, and every ref a default branch can be.
 * Their contents, since two writes can share a size and a timestamp. Null for
 * a folder not laid out as a repository, whose answer is then never kept.
 */
async function refFiles(repoDir: string): Promise<string | null> {
  const dotGit = join(repoDir, ".git");
  // A linked worktree and a submodule have a `.git` file naming their folder;
  // a bare repository is its own.
  const pointer = await text(dotGit);
  const gitDir =
    pointer === DIRECTORY
      ? dotGit
      : pointer === null
        ? repoDir
        : resolve(repoDir, pointer.replace(/^gitdir:/, "").trim());
  const checkedOut = await text(join(gitDir, "HEAD"));
  if (checkedOut === null || checkedOut === DIRECTORY) return null;
  const shared = await text(join(gitDir, "commondir"));
  const commonDir = shared === null ? gitDir : resolve(gitDir, shared.trim());
  const config = await text(join(commonDir, "config"));
  if (config === null) return null;
  const originHead = await text(join(commonDir, "refs", "remotes", "origin", "HEAD"));
  const branches = new Set(["main", "master"]);
  const current = /^ref: refs\/heads\/(.+)$/m.exec(checkedOut)?.[1];
  const remoteDefault = /^ref: refs\/remotes\/origin\/(.+)$/m.exec(originHead ?? "")?.[1];
  for (const name of [current, remoteDefault]) if (name) branches.add(name.trim());
  const others = [
    join(gitDir, "config.worktree"),
    join(commonDir, "packed-refs"),
    // A repository using reftable keeps every ref behind these lists.
    join(commonDir, "reftable", "tables.list"),
    join(gitDir, "reftable", "tables.list"),
    ...[...branches].flatMap((name) => [
      join(commonDir, "refs", "heads", name),
      join(commonDir, "refs", "remotes", "origin", name),
    ]),
  ];
  const contents = [checkedOut, config, originHead, ...(await Promise.all(others.map(text)))];
  return createHash("sha256")
    .update(JSON.stringify([others, contents]))
    .digest("hex");
}

const DIRECTORY = "\0directory";

/** A file's text, `DIRECTORY` for a folder, null when nothing is there; any other failure throws. */
async function text(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch (caught) {
    const code = (caught as NodeJS.ErrnoException).code;
    if (code === "EISDIR") return DIRECTORY;
    if (code === "ENOENT" || code === "ENOTDIR") return null;
    throw caught;
  }
}
