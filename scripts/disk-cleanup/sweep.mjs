import { randomBytes } from "node:crypto";
import { existsSync, lstatSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { isTracked, removeWorktreeEntry, unsavedReason, worktreeEntry } from "./git.mjs";
import {
  isWithin,
  overlaps,
  passesThroughLink,
  realPath,
  samePath,
  scanFolder,
} from "./paths.mjs";
import { loadedReason, useReason } from "./processes.mjs";
import { ownerReason } from "./records.mjs";
import { boundReason } from "./tools.mjs";

/**
 * A delete renames its folder first: to "claimed" while the last use check
 * runs, then to "deleting" once every rule has passed. So a "claimed" folder
 * is still whole and is judged again, and a "deleting" one may be half gone
 * and only needs finishing: its contents can no longer be read for rules.
 */
const CLAIM = /\.disk-cleanup-(claimed|deleting)-[0-9a-f]{8}$/;

function candidate(path, name, task) {
  return {
    path,
    original: path.replace(CLAIM, ""),
    deleting: CLAIM.exec(path)?.[1] === "deleting",
    name,
    task,
  };
}

/** The folders a settings entry holds, each with the tasks it belongs to. */
function candidates(folder, records) {
  const entries = readdirSync(folder.path, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const child = join(folder.path, entry.name);
    if (folder.holds === "task-temp") {
      // Only the temp folder: evidence, cards and conversations beside it are kept for good.
      if (!entry.isDirectory() || entry.isSymbolicLink()) return [];
      let names;
      try {
        names = readdirSync(child);
      } catch {
        // A task folder that vanished or cannot be read holds nothing to remove.
        return [];
      }
      return names
        .filter((name) => name.replace(CLAIM, "") === "temp")
        .map((name) => candidate(join(child, name), "temp", entry.name));
    }
    const name = entry.name.replace(CLAIM, "");
    // The app's trash names a copy by its task id and a random ending.
    return [candidate(child, name, name.replace(/-[0-9a-f]{8}$/, ""))];
  });
}

function owners(folder, { original, name, task }, records) {
  if (folder.holds === "hermes-copies") {
    if (!records.hermes) return null;
    const named = name.match(/t_[0-9a-f]{8}/g) ?? [];
    // A task that worked in a folder above, such as the project's own, owns no
    // copy there; while it is unfinished it may still be using one, so it holds it.
    return records.hermes.filter(
      (known) =>
        named.includes(known.id) ||
        (known.workspace &&
          (isWithin(original, known.workspace) ||
            (!known.finishedAt && isWithin(known.workspace, original)))),
    );
  }
  if (!records.infinitary) return null;
  return records.infinitary.filter((known) => known.id === task);
}

/** A held folder's size, for the list only: a file vanishing there changes nothing. */
function sizeOf(path) {
  try {
    return scanFolder(path).bytes;
  } catch {
    return 0;
  }
}

/** What the folder holds decides whether deleting it would lose something. */
function contentReason(folder, path, found, context) {
  const { fetch, temporary } = context;
  for (const secret of found.secrets) {
    if (!secret.repository || !isTracked(secret.repository, secret.path)) {
      return {
        reason: `holds what looks like a secret file, ${relative(path, secret.path)}`,
        doubtful: true,
      };
    }
  }
  if (found.bare.length > 0) {
    return { reason: "holds a bare repository, which may be the only one", doubtful: true };
  }
  const copy = folder.holds !== "task-temp";
  if ((copy && !found.repositories.some((dir) => samePath(dir, path))) || found.projects.length) {
    return { reason: "a project copy without Git history", doubtful: true };
  }
  for (const repository of found.repositories) {
    const unsaved = unsavedReason(repository, { candidate: path, temporary, fetch });
    if (unsaved) {
      const where = samePath(repository, path) ? "" : `${relative(path, repository)} `;
      return { reason: `${where}${unsaved}` };
    }
  }
  return null;
}

/**
 * One folder against every rule, cheapest first. `kept` carries the first
 * rule that holds it; anything that cannot be checked is a rule that holds it.
 */
export function judge(folder, candidate, context) {
  const { path, original } = candidate;
  const item = { path, bytes: 0 };
  const keep = (why) => ({ ...item, ...why, kept: true });
  try {
    const link = lstatSync(path);
    if (link.isSymbolicLink()) return keep({ reason: "a link, never followed" });
    if (!link.isDirectory()) return keep({ reason: "a file of its own", doubtful: true });
    if (!samePath(realPath(path), path)) return keep({ reason: "reached through a link" });
    if (context.keep.some((excluded) => overlaps(excluded, original))) {
      return keep({ reason: "the settings keep it" });
    }
    if (folder.holds === "other") {
      item.bytes = sizeOf(path);
      return keep({ reason: "only ever listed", doubtful: true });
    }
    const tasks = owners(folder, candidate, context.records);
    if (tasks?.length) item.task = tasks.map((task) => task.name).join(", ");
    const held = tasks
      ? ownerReason(tasks, context.now)
      : { reason: "no task record on this computer to show its task closed", task: candidate.task };
    if (held) {
      item.bytes = sizeOf(path);
      return keep(held);
    }
    const found = scanFolder(path);
    item.bytes = found.bytes;
    const unsafe = !candidate.deleting && contentReason(folder, path, found, context);
    if (unsafe) return keep(unsafe);
    const use =
      useReason(path, context.processes()) ??
      loadedReason(found.images) ??
      boundReason(path, context.bound());
    if (use) return keep({ reason: use });
    return { ...item, kept: false };
  } catch (error) {
    return keep({ reason: `could not be checked: ${error.message}` });
  }
}

/**
 * Deletes a folder that passed `judge` a moment ago. The rename claims it
 * first: Windows refuses it while anything inside is open, and nothing can
 * newly open the old name afterwards. `failed` marks a delete that went wrong,
 * as against a folder found in use.
 */
export function remove(candidate, context) {
  try {
    return claimAndRemove(candidate, context);
  } catch (error) {
    return { removed: false, failed: true, reason: `could not be removed: ${error.message}` };
  }
}

function claimAndRemove({ path, original, deleting }, context) {
  const suffix = randomBytes(4).toString("hex");
  const named = (stage) => `${original}.disk-cleanup-${stage}-${suffix}`;
  const found = scanFolder(path);
  const entries = found.repositories
    .map((dir) => worktreeEntry(dir, join(original, relative(path, dir))))
    .filter((entry) => entry && !isWithin(path, entry));
  const claimed = named(deleting ? "deleting" : "claimed");
  const unclaimable = (error) => ({
    removed: false,
    reason: `in use, it could not be claimed (${error.code})`,
  });
  try {
    renameSync(path, claimed);
  } catch (error) {
    return unclaimable(error);
  }
  // An open file follows its folder to the new name, so this sees one opened in between.
  const use =
    useReason(claimed, context.processes()) ??
    loadedReason(found.images.map((image) => join(claimed, relative(path, image))));
  if (use) {
    if (!deleting) renameSync(claimed, path);
    return { removed: false, reason: use };
  }
  const doomed = deleting ? claimed : named("deleting");
  if (!deleting) {
    try {
      renameSync(claimed, doomed);
    } catch (error) {
      renameSync(claimed, path);
      return unclaimable(error);
    }
  }
  // Before the files: once any are gone, the copy no longer says which entry is its own.
  for (const entry of entries) removeWorktreeEntry(entry);
  try {
    // Node's rm removes a link it meets and never what the link names.
    rmSync(doomed, { recursive: true, force: true, maxRetries: 3 });
  } catch (error) {
    return {
      removed: false,
      failed: true,
      reason: `could not be removed whole, a later run finishes it: ${error.message}`,
    };
  }
  return { removed: true };
}

export function listFolder(folder, records) {
  if (!existsSync(folder.path)) return { missing: true, found: [] };
  // A root behind a link could be anywhere, such as another drive's own files.
  if (passesThroughLink(folder.path)) throw new Error("it is reached through a link");
  return { found: candidates(folder, records) };
}
