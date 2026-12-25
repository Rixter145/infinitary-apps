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

/** The folders a settings entry holds, each with the tasks it belongs to. */
function candidates(folder, records) {
  const entries = readdirSync(folder.path, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const child = join(folder.path, entry.name);
    if (folder.holds === "task-temp") {
      // Only the temp folder: evidence, cards and conversations beside it are kept for good.
      const temp = join(child, "temp");
      if (!entry.isDirectory() || !existsSync(temp)) return [];
      return [{ path: temp, task: entry.name }];
    }
    // The app's trash names a copy by its task id and a random ending.
    return [{ path: child, task: entry.name.replace(/-[0-9a-f]{8}$/, ""), name: entry.name }];
  });
}

function owners(folder, candidate, records) {
  if (folder.holds === "hermes-copies") {
    if (!records.hermes) return null;
    const named = candidate.name.match(/t_[0-9a-f]{8}/g) ?? [];
    return records.hermes.filter(
      (task) =>
        named.includes(task.id) || (task.workspace && overlaps(candidate.path, task.workspace)),
    );
  }
  if (!records.infinitary) return null;
  return records.infinitary.filter((task) => task.id === candidate.task);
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
  const { path } = candidate;
  const item = { path, bytes: 0 };
  const keep = (why) => ({ ...item, ...why, kept: true });
  try {
    const link = lstatSync(path);
    if (link.isSymbolicLink()) return keep({ reason: "a link, never followed" });
    if (!link.isDirectory()) return keep({ reason: "a file of its own", doubtful: true });
    if (!samePath(realPath(path), path)) return keep({ reason: "reached through a link" });
    if (context.keep.some((excluded) => overlaps(excluded, path))) {
      return keep({ reason: "the settings keep it" });
    }
    const found = scanFolder(path);
    item.bytes = found.bytes;
    if (folder.holds === "other") return keep({ reason: "only ever listed", doubtful: true });
    const tasks = owners(folder, candidate, context.records);
    if (!tasks) {
      return keep({
        reason: "no task record on this computer to show its task closed",
        task: candidate.task,
      });
    }
    if (tasks.length > 0) item.task = tasks.map((task) => task.name).join(", ");
    const held = ownerReason(tasks, context.now) ?? contentReason(folder, path, found, context);
    if (held) return keep(held);
    const use =
      useReason(path, context.processes()) ??
      loadedReason(found.images) ??
      boundReason(path, context.bound());
    if (use) return keep({ reason: use });
    return { ...item, kept: false };
  } catch (error) {
    return keep({ reason: `could not be checked: ${error.message}`, doubtful: true });
  }
}

/**
 * Deletes a folder that passed `judge` a moment ago. The rename claims it
 * first: Windows refuses it while anything inside is open, and nothing can
 * newly open the old name afterwards.
 */
export function remove(candidate, context) {
  const { path } = candidate;
  const claimed = `${path}.cleanup-${randomBytes(4).toString("hex")}`;
  const entries = [];
  const found = scanFolder(path);
  for (const repository of found.repositories) {
    const entry = worktreeEntry(repository);
    if (entry && !isWithin(path, entry)) entries.push(entry);
  }
  try {
    renameSync(path, claimed);
  } catch (error) {
    return { removed: false, reason: `in use, it could not be claimed (${error.code})` };
  }
  try {
    // An open file follows its folder to the new name, so this sees one opened in between.
    const use =
      useReason(claimed, context.processes()) ??
      loadedReason(found.images.map((image) => join(claimed, relative(path, image))));
    if (use) {
      renameSync(claimed, path);
      return { removed: false, reason: use };
    }
    // Node's rm removes a link it meets and never what the link names.
    rmSync(claimed, { recursive: true, force: true, maxRetries: 3 });
  } catch (error) {
    // Back under its own name, the next run judges what is left.
    if (existsSync(claimed)) renameSync(claimed, path);
    return { removed: false, reason: `could not be removed whole: ${error.message}` };
  }
  for (const entry of entries) removeWorktreeEntry(entry);
  return { removed: true };
}

export function listFolder(folder, records) {
  if (!existsSync(folder.path)) return { missing: true, found: [] };
  // A root behind a link could be anywhere, such as another drive's own files.
  if (passesThroughLink(folder.path)) throw new Error("it is reached through a link");
  return { found: candidates(folder, records) };
}
