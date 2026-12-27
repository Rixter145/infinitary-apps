/**
 * The cleanup script (docs/disk-cleanup.md) against the ask it was built to:
 * a folder of each protected kind survives a real run, and a closed, saved,
 * unused, 7-day-old folder goes. The script runs as its own process over
 * made-up folders, real Git, the app's own task record, a record in Hermes's
 * shape, and real running programs.
 */
import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  closeSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { installRunning } from "../scripts/disk-cleanup/processes.mjs";
import { busySkips, compileLauncher, startProblems } from "../scripts/disk-cleanup/schedule.mjs";
import { cleanCaches } from "../scripts/disk-cleanup/tools.mjs";
import { openDatabase } from "../src/core/storage/db";
import { seedTask } from "../src/core/tasks/seedTask";
import { TaskService } from "../src/core/tasks/taskService";
import { scratchDir } from "./helpers/scratchDirs";

// The script reads running programs on Windows and Linux only.
// Each delete asks Windows for the running programs afresh, a few seconds each.
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });

const SCRIPT = join(import.meta.dirname, "..", "scripts", "disk-cleanup.mjs");
const DAY = 24 * 60 * 60 * 1000;
// A synchronous child blocks the event loop, so Vitest's own timeouts cannot end it.
const BOUNDED = { timeout: 150_000, killSignal: "SIGKILL" } as const;

// What uv 0.14.0 printed on Windows while another uv command held its cache.
const UV_BUSY =
  "Cache is currently in-use, waiting for other uv processes to finish (use `--force` to override)\nerror: Timeout (30s) when waiting for lock on `C:/cache` at `cache\\.lock`, is another uv process running?";

type Row = { path: string; reason?: string; doubtful?: boolean };
type Result = {
  mode: string;
  problems: string[];
  removed: Row[];
  wouldRemove: Row[];
  kept: Row[];
  docker: { what: string; outcome: string; detail?: string }[];
};

const write = (file: string, text = "content\n") => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const git = (dir: string, ...args: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-C", dir, ...args],
    { ...BOUNDED, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ).trim();

/** A made-up computer: every folder, record and settings file lives under `root`. */
function computer() {
  const root = realpathSync.native(scratchDir("disk-cleanup-"));
  const tasks = join(root, "work", "tasks");
  const worktrees = join(root, "work", "worktrees");
  const trash = join(root, "work", "worktree-trash");
  const hermes = join(root, "hermes-worktrees");
  for (const dir of [tasks, worktrees, trash, hermes]) mkdirSync(dir, { recursive: true });

  const remote = join(root, "remote.git");
  const project = join(root, "project");
  execFileSync("git", ["init", "--quiet", "--bare", "--initial-branch=main", remote], BOUNDED);
  execFileSync("git", ["clone", "--quiet", remote, project], { ...BOUNDED, stdio: "ignore" });
  write(join(project, ".gitignore"), "ignored/\n");
  git(project, "add", ".");
  git(project, "commit", "--quiet", "-m", "start");
  git(project, "push", "--quiet", "origin", "HEAD:main");

  // More commits on the remote than one command line can name.
  const branches = Array.from({ length: 1100 }, (_, at) =>
    [
      `commit refs/heads/other-${at}`,
      "committer Test <test@example.invalid> 0 +0000",
      `data ${String(at).length}`,
      `${at}`,
      "",
    ].join("\n"),
  );
  execFileSync("git", ["-C", remote, "fast-import", "--quiet"], {
    ...BOUNDED,
    input: branches.join("\n"),
  });

  const clone = (dir: string) => {
    execFileSync("git", ["clone", "--quiet", remote, dir], { ...BOUNDED, stdio: "ignore" });
    return dir;
  };

  const record = join(root, "record");
  const db = openDatabase(record);
  let now = Date.now() - 8 * DAY;
  const service = new TaskService({ db, strict: true, now: () => now });
  /** Files a task as of `at` and answers with the key the record names it by. */
  const task = (id: string, status: "cancelled" | "running" | "idle" | "queued", at = now) => {
    now = at;
    const filed = seedTask(service, { id, title: id, status });
    now = Date.now() - 8 * DAY;
    return filed.key ?? id;
  };

  const hermesFile = join(root, "kanban.db");
  const kanban = new DatabaseSync(hermesFile);
  kanban.exec(
    "CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, completed_at INTEGER, workspace_kind TEXT NOT NULL DEFAULT 'scratch', workspace_path TEXT)",
  );
  const hermesTask = (
    id: string,
    status: string,
    completedDaysAgo: number | null,
    workspace: string | null = null,
  ) => {
    const completed =
      completedDaysAgo === null ? null : Math.floor((Date.now() - completedDaysAgo * DAY) / 1000);
    kanban
      .prepare(
        "INSERT INTO tasks (id, title, status, created_at, completed_at, workspace_path) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(id, id, status, 1, completed, workspace);
  };

  const settingsFile = join(root, "settings.json");
  const settings = {
    reportDir: join(root, "reports"),
    records: { infinitary: join(record, "firstmate.db"), hermes: [hermesFile] },
    folders: [
      { path: tasks, holds: "task-temp" },
      { path: worktrees, holds: "task-copies" },
      { path: trash, holds: "task-copies" },
      { path: hermes, holds: "hermes-copies" },
    ],
    keep: [] as string[],
  };
  const save = (extra: object = {}) =>
    writeFileSync(settingsFile, JSON.stringify({ ...settings, ...extra }));

  const cli = (...args: string[]) =>
    spawnSync(process.execPath, [SCRIPT, ...args, "--settings", settingsFile], {
      ...BOUNDED,
      encoding: "utf8",
      cwd: root,
    });
  const run = (...args: string[]): Result => {
    const done = cli("run", ...args);
    const file = /^The list: (.+)$/m.exec(done.stdout)?.[1];
    if (!file) throw new Error(`no result list: ${done.stdout}${done.stderr}`);
    return JSON.parse(readFileSync(file, "utf8"));
  };

  return {
    root,
    tasks,
    worktrees,
    trash,
    hermes,
    project,
    clone,
    task,
    hermesTask,
    settings,
    save,
    cli,
    run,
    db,
    kanban,
  };
}

/** Every path under `root` with its size and time of change. */
function manifest(root: string, skip: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    if (path === skip) return [];
    const stat = lstatSync(path);
    if (entry.isDirectory()) return [path, ...manifest(path, skip)];
    return [`${path} ${stat.size} ${stat.mtimeMs}`];
  });
}

/** A process that stays alive until the suite ends, once it says it is up. */
function stays(
  children: ChildProcess[],
  bin: string,
  cwd: string,
  { args = [] as string[], library = "" } = {},
) {
  // Neither the command line nor the working folder names what is loaded.
  const script =
    "if (process.env.LIBRARY) process.dlopen({ exports: {} }, process.env.LIBRARY);" +
    "console.log('up'); setInterval(() => {}, 1000)";
  const child = spawn(bin, ["-e", script, ...args], {
    argv0: "node",
    cwd,
    env: { ...process.env, LIBRARY: library },
    stdio: ["ignore", "pipe", "ignore"],
  });
  children.push(child);
  return new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.stdout?.once("data", () => resolve());
  });
}

/** A real library Node can load: the one Rollup ships for this computer. */
function nativeAddon(): string {
  const vite = createRequire(createRequire(import.meta.url).resolve("vite/package.json"));
  const rollup = createRequire(vite.resolve("rollup"));
  const abi = process.platform === "win32" ? "msvc" : "gnu";
  return rollup.resolve(`@rollup/rollup-${process.platform}-${process.arch}-${abi}`);
}

const row = (rows: Row[], path: string) => rows.find((entry) => entry.path === path);

describe.skipIf(process.platform === "darwin")(
  "a real run over folders of every protected kind",
  () => {
    const children: ChildProcess[] = [];
    let openFile: number;
    let machine: ReturnType<typeof computer>;
    let listing: Result;
    let listingChanged: boolean;
    let result: Result;
    /** Folder to the words its reason must carry. */
    const protectedFolders = new Map<string, RegExp>();
    const eligible: string[] = [];
    let outside: string;
    let evidence: string[];
    let linkedEntry: string;

    beforeAll(async () => {
      machine = computer();
      const { root, tasks, worktrees, trash, hermes, project, clone, task, hermesTask } = machine;
      const temp = (id: string, status: Parameters<typeof task>[1] = "cancelled", at?: number) => {
        task(id, status, at);
        write(join(tasks, id, "temp", "scrap.txt"));
        return join(tasks, id, "temp");
      };
      const copy = (id: string) => {
        task(id, "cancelled");
        return clone(join(worktrees, id));
      };
      const protect = (path: string, reason: RegExp) => protectedFolders.set(path, reason);

      protect(temp("running", "running"), /is active/);
      protect(temp("parked", "idle"), /is active/);
      protect(temp("queued", "queued"), /is open/);
      protect(temp("recent", "cancelled", Date.now() - 6 * DAY), /less than 7 days/);

      write(join(tasks, "unknown", "temp", "scrap.txt"));
      protect(join(tasks, "unknown", "temp"), /no task record/);

      const edited = copy("uncommitted");
      write(join(edited, ".gitignore"), "changed\n");
      protect(edited, /uncommitted or untracked/);
      const added = copy("untracked");
      write(join(added, "new.txt"));
      protect(added, /uncommitted or untracked/);
      const stashed = copy("stashed");
      write(join(stashed, ".gitignore"), "changed\n");
      git(stashed, "stash", "push", "--quiet");
      protect(stashed, /stashed work/);
      const unpushed = copy("unpushed");
      write(join(unpushed, "work.txt"));
      git(unpushed, "add", ".");
      git(unpushed, "commit", "--quiet", "-m", "work");
      protect(unpushed, /on no remote/);

      task("no-git", "cancelled");
      write(join(worktrees, "no-git", "package.json"), "{}");
      protect(join(worktrees, "no-git"), /without Git history/);

      const secret = temp("secret");
      write(join(secret, ".env"), "TOKEN=made-up\n");
      protect(secret, /secret file/);

      const kept = temp("excluded");
      machine.settings.keep.push(kept);
      protect(kept, /settings keep it/);

      outside = join(root, "outside");
      write(join(outside, "keep-me.txt"));
      task("junction", "cancelled");
      symlinkSync(outside, join(worktrees, "junction"), "junction");
      protect(join(worktrees, "junction"), /a link, never followed/);

      const open = temp("open-file");
      openFile = openSync(join(open, "scrap.txt"), "r");
      protect(open, /in use|using it/);

      const working = temp("working-dir");
      await stays(children, process.execPath, working);
      protect(working, /in use|using it/);

      const running = temp("running-program");
      const program = join(running, basename(process.execPath));
      copyFileSync(process.execPath, program);
      chmodSync(program, 0o755);
      await stays(children, program, root);
      protect(running, /using it|is loaded/);

      const loading = temp("loaded-library");
      const library = join(loading, "addon.node");
      copyFileSync(nativeAddon(), library);
      await stays(children, process.execPath, root, { library });
      protect(loading, /using it|is loaded/);

      const named = temp("named");
      await stays(children, process.execPath, root, { args: [join(named, "scrap.txt")] });
      protect(named, /started naming it/);

      hermesTask("t_aaaaaaaa", "blocked", null);
      write(join(hermes, "t_aaaaaaaa", "scrap.txt"));
      protect(join(hermes, "t_aaaaaaaa"), /t_aaaaaaaa is blocked/);

      // A finished task that worked in the folder above owns no copy below it.
      hermesTask("t_cccccccc", "done", 8, root);
      clone(join(hermes, "unrecorded"));
      protect(join(hermes, "unrecorded"), /no task record says whose/);

      const busy = join(root, "busy-project");
      const busyCopy = join(busy, ".worktrees", "t_dddddddd");
      machine.settings.folders.push({ path: dirname(busyCopy), holds: "hermes-copies" });
      hermesTask("t_dddddddd", "done", 8);
      hermesTask("t_eeeeeeee", "blocked", null, busy);
      mkdirSync(dirname(busyCopy), { recursive: true });
      clone(busyCopy);
      protect(busyCopy, /t_eeeeeeee is blocked/);

      // A claim left before its delete began is a whole folder, judged again.
      task("claimed", "cancelled");
      const claimed = clone(join(worktrees, "claimed.disk-cleanup-claimed-00000000"));
      write(join(claimed, "new.txt"));
      protect(claimed, /uncommitted or untracked/);

      // What must go.
      // A delete cut off partway leaves a copy Git can no longer read.
      task("cut-off", "cancelled");
      const cutOff = join(worktrees, "cut-off.disk-cleanup-deleting-00000000");
      write(join(cutOff, "package.json"), "{}");
      eligible.push(cutOff);
      task("cut-off-temp", "cancelled");
      const cutOffTemp = join(tasks, "cut-off-temp", "temp.disk-cleanup-deleting-00000000");
      write(join(cutOffTemp, "scrap.txt"));
      eligible.push(cutOffTemp);
      const scrap = temp("closed");
      // A junction inside a folder that goes: the link goes, what it names stays.
      symlinkSync(outside, join(scrap, "link-out"), "junction");
      eligible.push(scrap);
      const records = [
        join(tasks, "closed", "evidence", "proof.txt"),
        join(tasks, "closed", "sessions", "talk.jsonl"),
      ];
      for (const file of records) write(file);
      evidence = records;

      eligible.push(copy("pushed"));

      task("linked", "cancelled");
      const linked = join(worktrees, "linked");
      git(project, "worktree", "add", "--quiet", "-b", "linked-work", linked);
      linkedEntry = join(project, ".git", "worktrees", "linked");
      eligible.push(linked);

      task("trashed", "cancelled");
      const trashed = join(trash, "trashed-0123abcd");
      clone(trashed);
      eligible.push(trashed);

      hermesTask("t_bbbbbbbb", "done", 8);
      const finished = clone(join(hermes, "t_bbbbbbbb"));
      eligible.push(finished);

      machine.save();
      expect(machine.cli("approve").status).toBe(0);
      const before = manifest(root, machine.settings.reportDir);
      listing = machine.run();
      listingChanged = manifest(root, machine.settings.reportDir).join("\n") !== before.join("\n");
      result = machine.run("--apply");
    });

    afterAll(() => {
      if (openFile !== undefined) closeSync(openFile);
      for (const child of children) child.kill();
      machine.db.close();
      machine.kanban.close();
    });

    it("changes nothing when only listing, though a folder is ready to go", () => {
      expect(listing.mode).toBe("list");
      expect(listing.removed).toEqual([]);
      expect(listing.wouldRemove.map((entry) => entry.path)).toEqual(
        expect.arrayContaining(eligible),
      );
      expect(listingChanged).toBe(false);
    });

    it("keeps a folder of each protected kind and says why", () => {
      expect(result.mode).toBe("delete");
      expect(result.problems).toEqual([]);
      for (const [path, reason] of protectedFolders) {
        expect(existsSync(path), path).toBe(true);
        expect(row(result.kept, path)?.reason, path).toMatch(reason);
      }
    });

    it("removes each closed, saved, unused, 7-day-old folder", () => {
      expect(result.removed.map((entry) => entry.path).sort()).toEqual([...eligible].sort());
      for (const path of eligible) expect(existsSync(path), path).toBe(false);
    });

    it("drops the removed copy's entry from its repository", () => {
      expect(existsSync(linkedEntry)).toBe(false);
    });

    it("never touches what a junction names, or a task's kept records", () => {
      expect(readFileSync(join(outside, "keep-me.txt"), "utf8")).toBe("content\n");
      for (const file of evidence) expect(existsSync(file), file).toBe(true);
    });
  },
);

describe.skipIf(process.platform === "darwin")("a run that may only list", () => {
  let machine: ReturnType<typeof computer>;
  let folder: string;

  beforeAll(() => {
    machine = computer();
    machine.task("closed", "cancelled");
    folder = join(machine.tasks, "closed", "temp");
    write(join(folder, "scrap.txt"));
    machine.save();
  });

  afterAll(() => {
    machine.db.close();
    machine.kanban.close();
  });

  const listsOnly = (result: Result, problem: RegExp) => {
    expect(result.mode).toBe("list");
    expect(result.problems.join("\n")).toMatch(problem);
    expect(existsSync(folder)).toBe(true);
  };

  it("deletes nothing before this computer's approval is recorded", () => {
    listsOnly(machine.run("--apply"), /no approval/);
  });

  it("deletes nothing once the settings differ from the approved ones", () => {
    expect(machine.cli("approve").status).toBe(0);
    machine.save({ keep: [join(machine.root, "elsewhere")] });
    listsOnly(machine.run("--apply"), /no approval/);
  });

  it("deletes nothing when a task record cannot be read", () => {
    machine.save({
      records: { ...machine.settings.records, hermes: [join(machine.root, "gone.db")] },
    });
    expect(machine.cli("approve").status).toBe(0);
    listsOnly(machine.run("--apply"), /could not be read/);
  });

  it("keeps a folder while Docker cannot say whether a container mounts it", () => {
    const refused = "process.stderr.write('permission denied'); process.exit(1)";
    machine.save({ docker: { command: [process.execPath, "-e", refused, "--"] } });
    expect(machine.cli("approve").status).toBe(0);
    const result = machine.run("--apply");
    expect(row(result.kept, folder)?.reason).toMatch(/Docker could not say/);
    expect(result.problems.join("\n")).toMatch(/permission denied/);
    expect(existsSync(folder)).toBe(true);
  });

  it("refuses settings with a name it does not know, however deep", () => {
    machine.save({ docker: { testStack: [] } });
    const done = machine.cli("run");
    expect([done.status, done.stderr]).toEqual([1, expect.stringContaining("testStack, unknown")]);
  });

  it("stops at its time limit, keeping and listing what it had not reached", () => {
    machine.save();
    expect(machine.cli("approve").status).toBe(0);
    const result = machine.run("--apply", "--limit-minutes", "0");
    expect(row(result.kept, folder)?.reason).toMatch(/0-minute limit/);
    expect(result.problems.join("\n")).toMatch(/1 folders and the caches wait/);
    expect(existsSync(folder)).toBe(true);
  });

  it("only lists task folders on a computer without the app's record", () => {
    machine.save({ records: {} });
    expect(machine.cli("approve").status).toBe(0);
    const result = machine.run("--apply");
    expect(row(result.kept, folder)?.reason).toMatch(/no task record on this computer/);
    expect(existsSync(folder)).toBe(true);
  });
});

// The follow-up ask: "folders are no longer judged twice".
describe.skipIf(process.platform === "darwin")("a deleting run's one judgment of a folder", () => {
  let machine: ReturnType<typeof computer>;
  let copy: string;
  let gitCalls: string;

  beforeAll(() => {
    machine = computer();
    machine.task("behind", "cancelled");
    copy = machine.clone(join(machine.worktrees, "behind"));
    write(join(copy, "work.txt"));
    git(copy, "add", ".");
    git(copy, "commit", "--quiet", "-m", "work");
    git(copy, "push", "--quiet", "origin", "HEAD:shared");
    // Someone else's commit on top: the copy has not fetched the remote's tip.
    git(machine.project, "fetch", "--quiet", "origin", "shared");
    git(machine.project, "checkout", "--quiet", "--detach", "FETCH_HEAD");
    git(machine.project, "commit", "--quiet", "--allow-empty", "-m", "more");
    git(machine.project, "push", "--quiet", "origin", "HEAD:shared");
    machine.task("ready", "cancelled");
    machine.clone(join(machine.worktrees, "ready"));
    machine.save();
    expect(machine.cli("approve").status).toBe(0);
    const trace = join(machine.root, "git-trace.txt");
    vi.stubEnv("GIT_TRACE", trace);
    machine.run("--apply");
    vi.unstubAllEnvs();
    gitCalls = readFileSync(trace, "utf8");
  });

  afterAll(() => {
    machine.db.close();
    machine.kanban.close();
  });

  it("asks Git for each of the two copies' changes once", () => {
    expect(gitCalls.match(/git status --porcelain/g)).toHaveLength(2);
  });

  it("removes a copy whose saved commits sit below a newer commit on the remote", () => {
    expect(existsSync(copy)).toBe(false);
  });
});

// The follow-up asks: "schedule honours --limit-minutes" and "a Windows run
// that ends without a result list is not read as success".
describe.skipIf(process.platform === "darwin")("the daily run", () => {
  let machine: ReturnType<typeof computer>;
  let ran: number;
  let reports: string;

  beforeAll(() => {
    machine = computer();
    machine.save();
    reports = machine.settings.reportDir;
    ran = Date.now();
    machine.run();
  });

  afterAll(() => {
    machine.db.close();
    machine.kanban.close();
  });

  it("is registered with the time limit it was given", () => {
    const shown = machine.cli("schedule", "--print", "--limit-minutes", "45");
    expect(shown.stdout).toMatch(/"--apply" "--limit-minutes" "45"/);
  });

  it("succeeded when its start left a finished list with no problem", () => {
    expect(startProblems({ at: ran, running: false }, reports)).toEqual([]);
  });

  it("failed when its start left no list, whatever other runs left", () => {
    for (const at of [ran + DAY, ran - DAY]) {
      expect(startProblems({ at, running: false }, reports).join()).toMatch(/left no result list/);
    }
  });

  it("is no success before it has started or while it is going", () => {
    expect(startProblems(null, reports).join()).toMatch(/never started/);
    expect(startProblems({ at: ran, running: true }, reports).join()).toMatch(/still going/);
  });

  it("carries the problems its list holds", () => {
    const reportDir = join(machine.root, "unapproved-reports");
    machine.save({ reportDir });
    const at = Date.now();
    machine.run("--apply");
    expect(startProblems({ at, running: false }, reportDir).join()).toMatch(/no approval/);
  });

  // Seen on Windows: the task stayed "Queued", so nothing ran.
  it("says so when Windows queued the run and never started it", () => {
    const start = { at: ran + DAY, running: false, queued: true };
    expect(startProblems(start, reports).join()).toMatch(/queued .* never started/);
  });

  // The ask: free space before and after each run, and a busy cache told apart
  // from a failure by the report, the check and the exit status.
  it("records each drive's free space, and ends a run with a busy cache as 75", () => {
    const reportDir = join(machine.root, "busy-reports");
    const busy = `process.stderr.write(${JSON.stringify(UV_BUSY)}); process.exit(2)`;
    machine.save({ reportDir, caches: [{ tool: "uv", command: [process.execPath, "-e", busy] }] });
    machine.cli("approve");
    const at = Date.now();
    const done = machine.cli("run", "--apply");
    expect(done.status).toBe(75);
    expect(done.stdout).toMatch(/Busy, the next run tries again: uv cache prune/);

    const [name = ""] = readdirSync(reportDir).filter((file) => file.startsWith("cleanup-"));
    const list = JSON.parse(readFileSync(join(reportDir, name), "utf8"));
    const drive = process.platform === "win32" ? `${reportDir.slice(0, 1).toUpperCase()}:\\` : "/";
    expect(list.freeBytes.before[drive]).toBeGreaterThan(0);
    expect(list.freeBytes.after[drive]).toBeGreaterThan(0);
    expect(list.problems).toEqual([]);

    const start = { at, running: false };
    expect(startProblems(start, reportDir)).toEqual([]);
    expect(busySkips(start, reportDir).join()).toMatch(/busy.*uv cache prune/);
  });

  // The ask: a run that died must not leave a lock that stops the next one.
  it("runs past a lock whose process id another program now has", () => {
    const reportDir = join(machine.root, "stale-lock-reports");
    machine.save({ reportDir });
    // This test's own process: alive, and no cleanup run.
    write(join(reportDir, "running.lock"), String(process.pid));
    expect(machine.cli("run").stderr).not.toMatch(/already going/);
    expect(existsSync(join(reportDir, "running.lock"))).toBe(false);
  });

  it("still refuses a second run while the first one lives", () => {
    const reportDir = join(machine.root, "live-lock-reports");
    machine.save({ reportDir });
    const first = spawn(process.execPath, ["-e", "setTimeout(() => {}, 120000)", "disk-cleanup"]);
    try {
      write(join(reportDir, "running.lock"), String(first.pid));
      expect(machine.cli("run").stderr).toMatch(/already going/);
    } finally {
      first.kill();
    }
  });

  // The scheduled task reads this program's exit status as the run's result.
  it.runIf(process.platform === "win32")("answers with the run's own exit status", () => {
    const launcher = join(machine.root, "hidden-run.exe");
    const build = ["$ErrorActionPreference = 'Stop'", ...compileLauncher(launcher)].join("\n");
    execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", build], BOUNDED);
    const script = join(machine.root, "a folder", "exits.cjs");
    write(script, "process.exit(Number(process.argv[2]))\n");
    const done = spawnSync(launcher, [process.execPath, script, "75"], BOUNDED);
    expect(done.status).toBe(75);
  });
});

describe.skipIf(process.platform === "darwin")("a Docker engine that does not answer", () => {
  let machine: ReturnType<typeof computer>;

  beforeAll(() => {
    machine = computer();
  });

  afterAll(() => {
    machine.db.close();
    machine.kanban.close();
  });

  /** A closed task's folder that goes unless a container may mount it. */
  const runAgainstDocker = (id: string, command: string[]) => {
    machine.task(id, "cancelled");
    const idle = join(machine.tasks, id, "temp");
    write(join(idle, "scrap.txt"));
    machine.save({ docker: { command } });
    expect(machine.cli("approve").status).toBe(0);
    return { idle, result: machine.run("--apply") };
  };

  it("keeps a folder when the docker program cannot be found", () => {
    const { idle, result } = runAgainstDocker("no-program", [join(machine.root, "no-docker")]);
    expect(row(result.kept, idle)?.reason).toMatch(/Docker could not say/);
    expect(existsSync(idle)).toBe(true);
  });

  it("removes a folder when the docker program says no engine is running", () => {
    // What Docker's client printed on Windows with nothing listening on its pipe.
    const message =
      "failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine; check if the path is correct and if the daemon is running: open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified.";
    const down = `process.stderr.write(${JSON.stringify(message)}); process.exit(1)`;
    const { idle } = runAgainstDocker("engine-down", [process.execPath, "-e", down, "--"]);
    expect(existsSync(idle)).toBe(false);
  });
});

/** A stand-in engine over a JSON file, answering the calls the script makes. */
const DOCKER_STAND_IN = `
const { readFileSync, writeFileSync } = require("node:fs");
const [state, ...args] = process.argv.slice(2);
const data = JSON.parse(readFileSync(state, "utf8"));
const save = () => writeFileSync(state, JSON.stringify(data));
const label = (name) => (entry) => entry.project === name;
const filter = args.find((arg, at) => args[at - 1] === "--filter");
const out = (lines) => process.stdout.write(lines.join("\\n"));
const [first, second] = args;
if (first === "version") out(["29"]);
else if (first === "ps") {
  const used = filter?.startsWith("volume=") ? filter.slice(7) : null;
  out(data.containers.filter((c) => !used || c.volume === used).map((c) => c.id));
} else if (first === "inspect") {
  out([JSON.stringify(data.containers.filter((c) => args.includes(c.id)).map((c) => ({
    Id: c.id,
    State: { Running: true },
    Mounts: c.mount ? [{ Type: "bind", Source: c.mount }] : [],
    Config: { Labels: { "com.docker.compose.project": c.project, "com.docker.compose.project.working_dir": c.from } },
  })))]);
} else if (first === "rm") {
  data.containers = data.containers.filter((c) => !args.includes(c.id));
  save();
} else if (second === "ls") {
  const kind = data[first + "s"];
  const project = filter?.split("=")[2];
  out(kind.filter((entry) => !project || label(project)(entry)).map((entry) => entry.name));
} else if (second === "rm") {
  if (args.includes("stuck")) {
    process.stderr.write("volume is stuck");
    process.exit(1);
  }
  data[first + "s"] = data[first + "s"].filter((entry) => !args.includes(entry.name));
  save();
}
`;

describe.skipIf(process.platform === "darwin")("Docker cleanup", () => {
  let machine: ReturnType<typeof computer>;
  let mounted: string;
  let unmounted: string;
  let result: Result;
  let after: {
    containers: { id: string }[];
    volumes: { name: string }[];
    networks: { name: string }[];
  };

  beforeAll(() => {
    machine = computer();
    const closed = machine.task("closed", "cancelled");
    const open = machine.task("open", "running");
    const gone = spawnSync(process.execPath, ["-e", ""], BOUNDED).pid;
    const stack = (id: string, pid: number, task: string) => ({
      id,
      project: `t-e2e-${pid}`,
      from: join(machine.tasks, task, "temp", "app"),
    });
    const ended = stack("ended", gone, "closed");
    const alive = stack("alive", process.pid, "closed");
    const ofOpenTask = { ...stack("open-task", gone, "open"), project: `t-e2e-open-${gone}` };
    const unowned = { id: "unowned", project: `t-e2e-unowned-${gone}`, from: machine.root };
    const temp = (id: string) => {
      machine.task(id, "cancelled");
      const folder = join(machine.tasks, id, "temp");
      write(join(folder, "scrap.txt"));
      return folder;
    };
    mounted = temp("mounted");
    unmounted = temp("unmounted");
    // Docker Desktop reports a Windows folder in the form it was given.
    const source =
      process.platform === "win32"
        ? `/run/desktop/mnt/host/${mounted[0]?.toLowerCase()}${mounted.slice(2).replaceAll("\\", "/")}`
        : mounted;
    const state = join(machine.root, "docker.json");
    const stub = join(machine.root, "docker.cjs");
    writeFileSync(stub, DOCKER_STAND_IN);
    writeFileSync(
      state,
      JSON.stringify({
        containers: [
          ended,
          alive,
          ofOpenTask,
          unowned,
          { id: "plain", project: "app", volume: "used", mount: source },
        ],
        volumes: [
          { name: `${ended.project}_db`, project: ended.project },
          { name: "of-closed" },
          { name: "of-open" },
          { name: "used" },
          { name: "unmapped" },
          { name: "stuck" },
        ],
        networks: [{ name: `${ended.project}_default`, project: ended.project }],
      }),
    );
    machine.save({
      docker: {
        command: [process.execPath, stub, state],
        testStacks: ["^t-e2e-(?:[a-z]+-)?(\\d+)$"],
        volumes: [
          { name: "of-closed", task: closed },
          { name: "of-open", task: open },
          { name: "used", task: closed },
          { name: "stuck", task: closed },
        ],
      },
    });
    expect(machine.cli("approve").status).toBe(0);
    result = machine.run("--apply");
    after = JSON.parse(readFileSync(state, "utf8"));
  });

  afterAll(() => {
    machine.db.close();
    machine.kanban.close();
  });

  it("removes only the ended test stack of a finished task, with what it created", () => {
    expect(after.containers.map((c) => c.id)).toEqual(["alive", "open-task", "unowned", "plain"]);
    expect(after.networks).toEqual([]);
  });

  it("removes only the volume of a finished task that no container uses", () => {
    expect(after.volumes.map((volume) => volume.name)).toEqual([
      "of-open",
      "used",
      "unmapped",
      "stuck",
    ]);
  });

  it("reports a volume that would not go as one of the run's problems", () => {
    expect(result.problems.join("\n")).toMatch(/volume stuck failed: .*volume is stuck/);
  });

  it("keeps the folder a running container mounts, and removes one none does", () => {
    expect(row(result.kept, mounted)?.reason).toMatch(/container mounts it/);
    expect(existsSync(mounted)).toBe(true);
    expect(existsSync(unmounted)).toBe(false);
  });
});

describe("cache cleanup", () => {
  const marker = () => join(scratchDir("disk-cleanup-cache-"), "called.txt");
  const tool = (file: string) => ({
    tool: "uv",
    command: [
      process.execPath,
      "-e",
      `require("node:fs").writeFileSync(${JSON.stringify(file)}, process.argv.slice(1).join(" "))`,
    ],
  });
  const installing = [{ pid: 1, parent: 0, command: "npm install left-pad", paths: [] }];

  it("asks the cache's own tool to prune it", () => {
    const file = marker();
    cleanCaches([tool(file)], { deleting: true, processes: () => [] });
    expect(readFileSync(file, "utf8")).toBe("cache prune");
  });

  const fake = (name: string, script: string) => ({
    tool: name,
    command: [process.execPath, "-e", script],
  });
  const prune = (cache: ReturnType<typeof fake>) =>
    cleanCaches([cache], { deleting: true, processes: () => [] })[0];

  // pnpm failed from a scheduled task's System32: it writes into the current folder.
  it("starts the tool in the home folder, wherever the run started", () => {
    const file = marker();
    prune(fake("pnpm", `require("node:fs").writeFileSync(${JSON.stringify(file)}, process.cwd())`));
    expect(realpathSync.native(readFileSync(file, "utf8"))).toBe(realpathSync.native(homedir()));
  });

  it("skips a cache uv holds locked, and waits for it only briefly", () => {
    const file = marker();
    const script = `require("node:fs").writeFileSync(${JSON.stringify(file)}, process.env.UV_LOCK_TIMEOUT); process.stderr.write(${JSON.stringify(UV_BUSY)}); process.exit(2)`;
    expect(prune(fake("uv", script))?.outcome).toBe("skipped");
    expect(readFileSync(file, "utf8")).toBe("30");
  });

  // What pnpm printed, on stdout, from C:\Windows\System32.
  it("fails a prune with what the tool said on stdout", () => {
    const said = "[EPERM] EPERM: operation not permitted, open 'C:\\Windows\\System32\\_tmp_1'";
    const failed = prune(fake("pnpm", `console.log(${JSON.stringify(said)}); process.exit(1)`));
    expect([failed?.outcome, failed?.detail?.includes(said)]).toEqual(["failed", true]);
  });

  const row = (command: string, pid = 10, parent = 1) => ({ pid, parent, command, paths: [] });
  const node = '"C:\\Program Files\\nodejs\\node.exe"';
  const npx = `${node} "C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npx-cli.js" some-server`;

  // The captain's rule: caches are pruned only when no install is running.
  it.each([
    `${node} "C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js" ci`,
    "C:\\Program Files\\nodejs\\node.exe C:\\tools\\pnpm\\bin\\pnpm.mjs install --frozen-lockfile",
    "node /usr/local/bin/pnpm --filter app add zod",
    `${node} "C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js" clean-install`,
    `${node} "C:\\Program Files\\nodejs\\node_modules\\corepack\\dist\\corepack.js" pnpm install`,
    "node /usr/local/bin/corepack pnpm@9.1.0 install",
    "node /usr/local/bin/corepack yarn",
    "node /usr/local/bin/yarn",
    "node /usr/local/bin/yarn.js --cwd app --frozen-lockfile",
    "uv.exe pip install torch",
    "python3 -m pip install requests",
    "uv.exe tool uvx some-server",
    npx,
  ])("counts a running install: %s", (command) => {
    expect(installRunning([row(command)])).toBe(true);
  });

  it.each([
    '"C:\\Program Files\\Git\\usr\\bin\\bash.exe" /c/app/load-run run -- pnpm install',
    'bash -c "sleep 60; npm install --silent"',
    'claude.exe --allowedTools "Bash(pnpm install *)"',
    "node /usr/local/bin/pnpm run build add",
    "node /usr/local/bin/yarn dev",
    "node /usr/local/bin/yarn --version",
    "node /usr/local/bin/corepack enable yarn",
    "node /usr/local/bin/corepack pnpm run build",
  ])("does not count a program that only names an install: %s", (command) => {
    expect(installRunning([row(command)])).toBe(false);
  });

  it.each([npx, "npm exec some-server", "uvx.exe some-server"])(
    "stops counting a launcher once it has started its program: %s",
    (command) => {
      const server = row("some-server --stdio", 11, 10);
      expect(installRunning([row(command), server])).toBe(false);
    },
  );

  it("leaves a cache alone while an install runs, and when only listing", () => {
    const file = marker();
    const [busy] = cleanCaches([tool(file)], { deleting: true, processes: () => installing });
    const [listed] = cleanCaches([tool(file)], { deleting: false, processes: () => [] });
    expect([busy?.outcome, listed?.outcome]).toEqual(["skipped", "would run"]);
    expect(existsSync(file)).toBe(false);
  });
});
