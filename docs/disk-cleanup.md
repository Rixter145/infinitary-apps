# Disk cleanup

`scripts/disk-cleanup.mjs` removes finished agent leftovers and unused cache entries from one computer.
It applies fixed rules and uses no model.
It runs on Windows and Linux with plain Node 22.13 or later, and needs no install: copy `disk-cleanup.mjs` together with the `disk-cleanup` folder beside it.
`tests/disk-cleanup.test.ts` holds a folder of each protected kind through a real run.

## Commands

```sh
node disk-cleanup.mjs run --settings <file>            # lists, changes nothing
node disk-cleanup.mjs approve --settings <file>        # records this computer's approval
node disk-cleanup.mjs run --settings <file> --apply    # deletes by the rules
node disk-cleanup.mjs schedule --settings <file>       # registers the daily run
node disk-cleanup.mjs check --settings <file>          # Windows: did its last start succeed
```

Every run writes a dated list, `cleanup-<time>.json`, in the settings' `reportDir`.
It names each folder removed, each that would go, and each kept with the reason.
A kept row marked `doubtful` is one no rule will ever clear, so a person judges it.
The command ends with status 1 when the run has a problem to report.

A run stops starting on folders after 120 minutes, or `--limit-minutes <n>`, which `schedule` also takes for the daily run.
It keeps and lists the folders it had not reached, leaves the caches, and reports this as a problem.
Each program it runs has its own time limit too, so a run that nobody watches ends.

## Approval

A run deletes only when an approval is recorded for this computer and for the settings as they read now.
Run it once without `--apply`, read the list, then `approve`.
Any change to the settings ends the approval.

## Settings

The settings are one JSON file per computer, kept outside any repository.
Every path is a full path, and an unknown name anywhere in it refuses the whole file.

```json
{
  "reportDir": "/home/someone/disk-cleanup/reports",
  "records": {
    "infinitary": "/home/someone/app-data/firstmate.db",
    "hermes": ["/home/someone/.hermes/kanban.db"]
  },
  "folders": [
    { "path": "/home/someone/app-data/work/tasks", "holds": "task-temp" },
    { "path": "/home/someone/app-data/work/worktrees", "holds": "task-copies" },
    { "path": "/home/someone/app-data/work/worktree-trash", "holds": "task-copies" },
    { "path": "/home/someone/project/.worktrees", "holds": "hermes-copies" },
    { "path": "/home/someone/scratch", "holds": "other" }
  ],
  "keep": ["/home/someone/app-data/work/tasks/example-task"],
  "caches": [{ "tool": "uv" }, { "tool": "pnpm" }, { "tool": "npm" }],
  "docker": {
    "testStacks": ["^app-e2e-(\\d+)$"],
    "volumes": [{ "name": "app_pgdata", "task": "APP-12" }]
  }
}
```

| `holds` | What a child folder is | What can be removed |
| --- | --- | --- |
| `task-temp` | An Infinitary task's folder | Only its `temp` folder; evidence, cards and conversations beside it are never looked at |
| `task-copies` | A working copy named by its task, or by its task and a trash ending | The copy |
| `hermes-copies` | A working copy of a Hermes task, named with its id or recorded as its workspace | The copy |
| `other` | Anything else | Nothing; each is listed |

`keep` names folders to leave alone, together with everything above and below them.
Put there whatever another cleanup already owns.

`records.infinitary` belongs only in the settings of the computer that holds the app's task record.
Without it, a run lists Infinitary's task folders and removes none.
Both records are opened read-only.

## What lets a folder go

All of these hold, checked once per run; a deleting run checks a folder right before it deletes it:

1. Every task it belongs to finished (done or dropped, or done or archived in Hermes) at least 7 days ago.
2. It is not a link or junction and is not reached through one.
3. The settings do not keep it.
4. It holds no file named like a secret or credential that Git does not track.
5. A working copy has its own `.git`, and holds no project files outside a repository and no bare repository.
6. Each repository in it has no uncommitted or untracked file, no stash, no unfinished rebase, merge or bisect, and no other working copy that depends on it.
7. A remote, asked at that moment, holds each of its commits.
   A remote inside a folder the settings list does not count.
   A deleting run fetches first; a listing run writes nothing, so it can name such a copy as unsaved when its remote has moved on.
8. No running program is seen using it: its program file or a loaded library lies inside, its command line names it, its working folder or an open file is inside, or a running container mounts it.

A rule the run finds it cannot check keeps the folder.
A task record that cannot be read stops all deleting.
The checks stop short in three places:

- Another user's processes may not be readable, on Linux their open files and working folders and on Windows their command lines; what cannot be read counts as unused.
- Containers are asked about only when the settings have a `docker` entry.
- A copy that goes takes its ignored files with it, unlisted; only those named like a secret keep it.

A Hermes task that worked in a folder above a copy does not own it, and holds it only while unfinished.

A link or junction is never followed.
Removing a folder removes a link inside it and leaves what the link names.

Windows lists no open files without administrator rights.
There, an open file or a working folder is found when the delete renames the folder first, which Windows refuses, so a listing can name a folder that the delete then keeps.

A delete renames its folder, to a name ending in `.disk-cleanup-claimed-` and then `.disk-cleanup-deleting-` with a random ending.
A run that stops partway leaves that name: a later run judges a claimed folder again, and finishes a deleting one once its task, the settings and the use checks still allow it.

A linked working copy's entry in its repository goes with the copy.
Its branch stays.

## Caches and Docker

Each cache is pruned by its own tool: `uv cache prune`, `pnpm store prune` or `npm cache verify`.
A run skips them while a package install is running.
The installer itself counts, also when Corepack starts it, not a shell or a queue still waiting to start one.
`yarn` with no command is an install.
`npx`, `uvx`, `exec`, `dlx` and `create` count only until they have started the program they fetch.
A cache entry can name another `command` to start the tool with.

Docker cleanup covers only what the settings name.
A `testStacks` pattern matches a Compose project name and captures the process id of the run that started it.
The stack goes, with its volumes and networks, once that process has ended and the task whose folder started it finished at least 7 days ago.
A `volumes` entry goes once its task, named by key, finished at least 7 days ago and no container uses it.
When Docker does not answer, a run leaves it alone and reports it.
Unless the answer shows that no engine is running, it also keeps every folder it would have removed, since a container may mount one.
A `docker` program that cannot be found does not show that.

A cache, stack, volume or folder that fails to go is one of the run's problems.

## The daily run

`schedule` registers `run --apply` every day at 3:30, or at `--at HH:MM`, under the name `disk-cleanup`, or `--name`.
`--print` shows what it would register and registers nothing.
It records the Node and script paths it was started with, so run it again after either moves.

- **Windows**: a Task Scheduler task that starts as soon as the computer is back after a missed time.
  It reads the time on the computer's own clock, and runs while that user is signed in.
  It opens no window, and the task's last result reads 0 even when the run failed or never got going, so never read it as success.
  `check` compares the task's last start with the result lists instead, for the same `--name`.
  It ends with status 1 and says why when that start left no list, did not finish, is still going or had a problem.
- **Linux**: a systemd user timer with `Persistent=true`, on Pacific time.
  It runs while the user is signed out only with lingering on (`loginctl enable-linger`).
