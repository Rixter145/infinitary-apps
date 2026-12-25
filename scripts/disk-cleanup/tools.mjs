import { spawnSync } from "node:child_process";
import { isWithin, overlaps } from "./paths.mjs";
import { installRunning, isAlive } from "./processes.mjs";
import { ownerReason } from "./records.mjs";

/** Each cache is emptied of unused entries by its own tool, never by deleting files. */
export const CACHE_TOOLS = {
  uv: ["cache", "prune"],
  pnpm: ["store", "prune"],
  npm: ["cache", "verify"],
};

function run(bin, args) {
  // npm and pnpm are command scripts on Windows, which only its shell starts.
  const [file, ...first] =
    process.platform === "win32" && bin.length === 1 ? ["cmd.exe", "/d", "/c", ...bin] : bin;
  const done = spawnSync(file, [...first, ...args], {
    encoding: "utf8",
    timeout: 30 * 60_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (done.status !== 0) {
    const why = (done.stderr || done.error?.message || `exit ${done.status}`).trim();
    throw new Error(`${[...bin, ...args].join(" ")}: ${why}`);
  }
  return `${done.stdout}${done.stderr}`.trim();
}

export function cleanCaches(caches, { deleting, processes }) {
  return caches.map(({ tool, command = [tool] }) => {
    const args = CACHE_TOOLS[tool];
    const what = `${tool} ${args.join(" ")}`;
    if (!deleting) return { what, outcome: "would run" };
    try {
      if (installRunning(processes())) {
        return { what, outcome: "skipped", detail: "an install is running" };
      }
      return { what, outcome: "ran", detail: run(command, args).slice(-2000) };
    } catch (error) {
      return { what, outcome: "failed", detail: error.message };
    }
  });
}

const PROJECT = "com.docker.compose.project";

/**
 * Whether a failed call shows there is no engine to run containers. Any other
 * failure, such as a timeout or a refused socket, leaves that unknown.
 */
export const engineIsDown = (error) =>
  error.code === "ENOENT" ||
  (!/permission denied|access is denied/i.test(error.message) &&
    /daemon running|cannot find the file specified|no such file or directory|refused/i.test(
      error.message,
    ));

export function dockerClient(command = ["docker"]) {
  const [file, ...first] = command;
  const call = (...args) => {
    const done = spawnSync(file, [...first, ...args], { encoding: "utf8", timeout: 120_000 });
    if (done.status !== 0) {
      const failure = new Error(
        (done.stderr || done.error?.message || `exit ${done.status}`).trim(),
      );
      throw Object.assign(failure, { code: done.error?.code });
    }
    return done.stdout.split("\n").filter(Boolean);
  };
  // A few at a time: every id on one command line can pass what Windows holds.
  const callEach = (args, items) => {
    const answers = [];
    for (let at = 0; at < items.length; at += 100) {
      answers.push(call(...args, ...items.slice(at, at + 100)));
    }
    return answers;
  };
  const containers = () =>
    callEach(["inspect"], call("ps", "--all", "--quiet", "--no-trunc")).flatMap((answer) =>
      JSON.parse(answer.join("\n")),
    );
  return { call, callEach, containers };
}

/**
 * A Windows folder as Docker may report it mounted: it answers with whichever
 * form it was given, such as `/run/desktop/mnt/host/c/x` or `//c/x` for `C:\x`.
 */
const hostPath = (source) =>
  process.platform === "win32"
    ? source.replace(
        /^\/+(?:(?:run\/desktop\/mnt\/host|host_mnt|mnt\/host|mnt)\/)?([a-z])(?=\/|$)/i,
        "$1:",
      )
    : source;

/** The folders running containers mount from this computer: in use while they run. */
export const boundFolders = (docker) =>
  docker
    .containers()
    .filter((container) => container.State?.Running)
    .flatMap((container) => container.Mounts ?? [])
    .filter((mount) => mount.Type === "bind")
    .map((mount) => hostPath(mount.Source));

export const boundReason = (dir, bound) =>
  bound.some((source) => overlaps(dir, source)) ? "a running container mounts it" : null;

/** The task whose folder the stack was started from. */
function stackOwner(members, taskFolders, tasks) {
  const owners = [];
  for (const member of members) {
    const from = member.Config.Labels["com.docker.compose.project.working_dir"];
    for (const folder of taskFolders) {
      if (!from || !isWithin(folder, from)) continue;
      const id = from.slice(folder.length).split(/[\\/]/).find(Boolean);
      owners.push(...tasks.filter((task) => task.id === id));
    }
  }
  return owners;
}

/**
 * Test stacks whose run has ended and whose task finished, and the volumes
 * the settings name for a finished task. Everything else is listed or left.
 */
export function cleanDocker(settings, { deleting, records, taskFolders, now, results }) {
  const docker = dockerClient(settings.command);
  const tasks = records.infinitary;
  const note = (what, outcome, detail) => results.push({ what, outcome, detail });
  const patterns = (settings.testStacks ?? []).map((source) => new RegExp(source));
  const stacks = new Map();
  for (const container of docker.containers()) {
    const project = container.Config?.Labels?.[PROJECT];
    if (project && patterns.some((pattern) => pattern.test(project))) {
      stacks.set(project, [...(stacks.get(project) ?? []), container]);
    }
  }
  for (const [project, members] of stacks) {
    const what = `test stack ${project}`;
    const pid = Number(patterns.map((pattern) => pattern.exec(project)?.[1]).find(Boolean));
    if (!pid) note(what, "kept", "its name gives no process to check");
    else if (isAlive(pid)) note(what, "kept", "its run may still be alive");
    else if (!tasks) note(what, "kept", "no task record on this computer");
    else {
      const owner = ownerReason(stackOwner(members, taskFolders, tasks), now);
      if (owner) note(what, "kept", owner.reason);
      else if (!deleting) note(what, "would remove");
      else {
        try {
          const ids = members.map((member) => member.Id);
          docker.callEach(["rm", "--force", "--volumes"], ids);
          const labelled = ["--quiet", "--filter", `label=${PROJECT}=${project}`];
          for (const kind of ["volume", "network"]) {
            const names = docker.call(kind, "ls", ...labelled);
            docker.callEach([kind, "rm"], names);
          }
          note(what, "removed");
        } catch (error) {
          note(what, "failed", error.message);
        }
      }
    }
  }
  const volumes = new Set(docker.call("volume", "ls", "--quiet"));
  for (const { name, task } of settings.volumes ?? []) {
    if (!volumes.has(name)) continue;
    const what = `volume ${name}`;
    const owner = tasks
      ? ownerReason(
          tasks.filter((known) => known.name === task),
          now,
        )
      : { reason: "no task record on this computer" };
    if (owner) note(what, "kept", owner.reason);
    else if (docker.call("ps", "--all", "--quiet", "--filter", `volume=${name}`).length > 0) {
      note(what, "kept", "a container uses it");
    } else if (!deleting) note(what, "would remove");
    else {
      try {
        docker.call("volume", "rm", name);
        note(what, "removed");
      } catch (error) {
        note(what, "failed", error.message);
      }
    }
  }
}
