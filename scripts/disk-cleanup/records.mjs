import { DatabaseSync } from "node:sqlite";

export const MIN_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function rows(file, sql) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    db.exec("PRAGMA busy_timeout = 10000");
    return db.prepare(sql).all();
  } finally {
    db.close();
  }
}

/** The app's task record: a task's folders are named by its id, a Docker volume's owner by its key. */
function infinitaryTasks(file) {
  return rows(file, "SELECT id, key, status, closed_at FROM tasks").map((row) => ({
    id: row.id,
    name: row.key ?? row.id,
    status: row.status,
    finishedAt: ["done", "dropped"].includes(row.status) ? row.closed_at : null,
  }));
}

/** Hermes's kanban record, whose times are in seconds. */
function hermesTasks(file) {
  return rows(file, "SELECT id, status, completed_at, workspace_path FROM tasks").map((row) => ({
    id: row.id,
    name: row.id,
    status: row.status,
    workspace: row.workspace_path,
    finishedAt:
      ["done", "archived"].includes(row.status) && row.completed_at
        ? row.completed_at * 1000
        : null,
  }));
}

/**
 * Every record the settings name, read fresh. `problems` holds each one that
 * could not be read, and a run with any problem deletes nothing.
 */
export function readRecords(records) {
  const read = { infinitary: null, hermes: null, problems: [] };
  const attempt = (file, reader) => {
    try {
      return reader(file);
    } catch (error) {
      read.problems.push(`the task record ${file} could not be read: ${error.message}`);
      return [];
    }
  };
  if (records.infinitary) read.infinitary = attempt(records.infinitary, infinitaryTasks);
  if (records.hermes) read.hermes = records.hermes.flatMap((file) => attempt(file, hermesTasks));
  return read;
}

/** Why the folder's owner does not let it go yet, or null. */
export function ownerReason(owners, now) {
  if (owners.length === 0) return { reason: "no task record says whose it is", doubtful: true };
  for (const task of owners) {
    if (!task.finishedAt) return { reason: `task ${task.name} is ${task.status}` };
    if (now - task.finishedAt < MIN_AGE_MS) {
      return { reason: `task ${task.name} finished less than 7 days ago` };
    }
  }
  return null;
}
